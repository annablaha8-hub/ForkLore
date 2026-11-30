package com.team2c.forklore.collab;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.team2c.forklore.collaborator.CollaboratorRole;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;

/**
 * Tests that CollabNotifier sends story-change notifications to the collaboration server.
 *
 * <p>These tests use Java's built-in HTTP server on an available local port. This lets us
 * inspect the actual HTTP request without needing a running collaboration server.
 */
class CollabNotifierTest {

    /**
     * Verifies that a story-change event sends a POST request with the expected path,
     * internal-secret header, and JSON body.
     */
    @Test
    void storyChangedSendsExpectedHttpRequest() throws IOException {
        AtomicReference<String> requestPath = new AtomicReference<>();
        AtomicReference<String> requestSecret = new AtomicReference<>();
        AtomicReference<String> requestBody = new AtomicReference<>();

        // Start a local HTTP server on an automatically assigned available port.
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);

        server.createContext("/internal/story-changed", exchange -> {
            requestPath.set(exchange.getRequestURI().getPath());
            requestSecret.set(exchange.getRequestHeaders().getFirst("x-internal-secret"));
            requestBody.set(new String(
                    exchange.getRequestBody().readAllBytes(),
                    StandardCharsets.UTF_8));

            // Return success so RestClient does not treat the request as a failure.
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });

        server.start();

        try {
            int port = server.getAddress().getPort();

            // Point the notifier at the local test server.
            CollabNotifier notifier =
                    new CollabNotifier("http://localhost:" + port, "s3cret");

            // Send the event that should trigger the HTTP request.
            notifier.onStoryChanged(new StoryChanged(3L, "node-created"));

            // Verify the request was sent to the correct endpoint.
            assertEquals("/internal/story-changed", requestPath.get());

            // Verify the shared internal secret was included.
            assertEquals("s3cret", requestSecret.get());

            // Verify the event was serialized into the expected JSON.
            ObjectMapper mapper = new ObjectMapper();

            assertEquals(
                    mapper.readTree("{\"storyId\":3,\"type\":\"node-created\"}"),
                    mapper.readTree(requestBody.get()));
        } finally {
            // Always stop the server, even if an assertion fails.
            server.stop(0);
        }
    }

    /**
     * Verifies that an empty collaboration-server URL disables notifications.
     * No HTTP request should be attempted.
     */
    @Test
    void blankUrlSendsNothing() {
        AtomicInteger requestCount = new AtomicInteger();

        // Start a local server so we can detect whether the notifier contacts it.
        HttpServer server;
        try {
            server = HttpServer.create(new InetSocketAddress(0), 0);
        } catch (IOException e) {
            throw new AssertionError("Could not start test HTTP server", e);
        }

        server.createContext("/", exchange -> {
            requestCount.incrementAndGet();
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });

        server.start();

        try {
            // Even though a server is available, a blank URL must prevent any request.
            CollabNotifier notifier = new CollabNotifier("", "s3cret");

            notifier.onStoryChanged(new StoryChanged(3L, "node-created"));

            assertEquals(0, requestCount.get());
        } finally {
            server.stop(0);
        }
    }

    /**
     * Verifies that a failed HTTP connection does not propagate an exception.
     * The collaboration server may be temporarily unavailable, but the application
     * should continue running.
     */
    @Test
    void unreachableServerDoesNotThrow() throws IOException {
        // Reserve an available port, then close the server so nothing listens on it.
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        int port = server.getAddress().getPort();
        server.stop(0);

        CollabNotifier notifier =
                new CollabNotifier("http://localhost:" + port, "s3cret");

        // CollabNotifier catches HTTP failures internally, so this should not throw.
        assertDoesNotThrow(() ->
                notifier.onStoryChanged(new StoryChanged(3L, "node-created")));
    }

    /**
     * Verifies that a role change tells the collaboration server both the old and the new role,
     * so it can tell the user what changed.
     */
    @Test
    void accessChangedSendsPreviousAndNewRole() throws IOException {
        String body = postedBody("/internal/access-changed", notifier ->
                notifier.onAccessChanged(new CollabNotifier.AccessChanged(
                        3L, 8L, CollaboratorRole.EDITOR, CollaboratorRole.VIEWER)));

        ObjectMapper mapper = new ObjectMapper();

        assertEquals(
                mapper.readTree("{\"storyId\":3,\"userId\":8,"
                        + "\"previousRole\":\"EDITOR\",\"role\":\"VIEWER\"}"),
                mapper.readTree(body));
    }

    /**
     * Verifies that a user who is removed from a story is reported with the role NONE, because
     * the collaboration server has no concept of a null role.
     */
    @Test
    void removedUserIsSentAsRoleNone() throws IOException {
        String body = postedBody("/internal/access-changed", notifier ->
                notifier.onAccessChanged(new CollabNotifier.AccessChanged(
                        3L, 8L, CollaboratorRole.COMMENTER, null)));

        ObjectMapper mapper = new ObjectMapper();

        assertEquals(
                mapper.readTree("{\"storyId\":3,\"userId\":8,"
                        + "\"previousRole\":\"COMMENTER\",\"role\":\"NONE\"}"),
                mapper.readTree(body));
    }

    /**
     * Runs {@code action} against a notifier that points at a local HTTP server, and returns the
     * JSON body of the request the server received on {@code path}.
     */
    private String postedBody(String path, Consumer<CollabNotifier> action) throws IOException {
        AtomicReference<String> requestBody = new AtomicReference<>();

        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext(path, exchange -> {
            requestBody.set(new String(
                    exchange.getRequestBody().readAllBytes(),
                    StandardCharsets.UTF_8));
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });
        server.start();

        try {
            action.accept(new CollabNotifier(
                    "http://localhost:" + server.getAddress().getPort(), "s3cret"));
            return requestBody.get();
        } finally {
            server.stop(0);
        }
    }
}