export const HELP_CONTENT = {
  login: {
    intro: 'Sign in to return to your ForkLore account.',
    sections: [
      {
        heading: 'Sign in',
        items: [
          'Enter your username and password, then choose Log in. Both fields are required.',
          'If sign-in fails (username or password is incorrect), an error appears above the Log in button.',
          'There is currently no way to reset a forgotten password.'
        ],
      },
      {
        heading: 'Password visibility',
        items: ['Use the eye button in the password field to show or hide what you typed.'],
      },
      {
        heading: 'New to ForkLore?',
        items: ['Choose Create an account below the form to register or follow the link on the page.'],
      },
    ],
  },
  signUp: {
    intro: 'Create a ForkLore account to start writing and collaborating on branching stories.',
    sections: [
      {
        heading: 'Account details',
        items: [
          'Enter a username, email address, password, and password confirmation. All four fields are required.',
          'Enter the same password in both password fields.',
        ],
      },
      {
        heading: 'Create your account',
        items: [
          'Choose Create account to submit the form. If account creation succeeds, you will be sent to Log in.',
          'If the passwords do not match or the username or email is already taken, an error appears on this page.',
        ],
      },
      {
        heading: 'Already have an account?',
        items: ['Choose Log in below the form to sign in instead.'],
      },
    ],
  },
  discover: {
    intro: 'Discover shows public stories that their authors have published.',
    sections: [
      {
        heading: 'Search and filter',
        items: [
          'Search by story title or description. Results update after you pause typing.',
          'Select one or more tag chips to narrow the results. Choose Clear tags to remove the selected tags.',
          'If no stories match, try different search words or remove a tag.',
          'Type title in the search box to find stories with that word in their title.',
        ],
      },
      {
        heading: 'Open a story',
        items: [
          'Select a story card to open it in the reader.',
          'Choose Load more at the bottom of the results when it is available.',
          'If no stories match, try different search words or remove a tag.',
        ],
      },
    ],
  },
  myStories: {
    intro: 'My stories lists stories you own and stories shared with you as a collaborator.',
    sections: [
      {
        heading: 'Open and read stories',
        items: [
          'Select the main part of a story card to open its chapter editor and story graph.',
          'Choose Read on a card to open the story reader.',
        ],
      },
      {
        heading: 'Create Stories',
        items: [
          'Choose Create story to enter a title, description, visibility, and tags before adding chapters.',
          'Owners and editors can use a story card options menu to edit it. Only the owner can delete it.',
        ],
      },
      {
        heading: 'Edit Story Metadata after Creation',
        items: [
          'Click on the 3-dot menu on a story card and select Edit story to change the title, description, visibility, status, and tags.',
          'To delete, click on the 3-dot menu and select Delete story. You will be asked to confirm before the story is deleted.',
          'Only the story owner can delete a story. Collaborators can only edit chapters and choices.',
        ],
      },
      {
        heading: 'Publish and Unpublish',
        items: [
          'To publish a story, click on the 3-dot menu and select Edit story. Change the status to Published and the visibility to public and save.',
          'To unpublish a story, click on the 3-dot menu and select Edit story. Change the status to Draft or Archived and save and visibility to Private or Unlisted.',
        ],
      },
       {
        heading: 'Understanding the Story Status and Visibility',
        items: [
          'Draft stories are only visible to their owners and editors.',
          'Archived stories are not visible in Discover or search results.',
          'Public stories are visible in Discover and search results when their status is Published.',
          'Private and unlisted stories do not appear in Discover. Public stories appear there only when their status is Published.',
        ],
      },
       {
        heading: 'Understanding the Story Cards',
        items: [
          'The story card shows the title, description, and tags. It also shows the story status and visibility.',
          'The story card has a 3-dot menu with options to edit or delete the story. Only the owner can delete a story.',
          'The story card has a Read button to open the story reader.',
        ],
      },
    ],
  },
  createStory: {
    intro: 'Set up the story details here. You can add its opening chapter after creating the story.',
    sections: [
      {
        heading: 'Story details',
        items: [
          'Enter a title; it is required. A description is optional and appears on the story card.',
          'Choose tags to help describe the story.',
        ],
      },
      {
        heading: 'Visibility',
        items: [
          'Private and unlisted stories do not appear in Discover. Public stories appear there only when their status is Published.',
          'New stories start as drafts. To publish a public story, edit it later and change its status to Published.',
        ],
      },
      {
        heading: 'Finish',
        items: ['Choose Create to save the story, or Cancel to leave without creating it.'],
      },
    ],
  },
  storyEditor: {
    intro: 'Write and organize chapters in the editor panel and story graph.',
    sections: [
      {
        heading: 'Write a chapter',
        items: [
          'Select a chapter in the graph to open it in the editor. Enter its title and text; the chapter text syncs and saves automatically.',
          'Use the formatting toolbar for bold, italic, headings, and lists. Chapter titles and incoming choice labels save after you pause typing.',
          'The graph highlights the open chapter. Use its controls to add a branch, connect to an existing chapter, or delete an eligible leaf chapter.',
          'The opening chapter cannot be deleted. A chapter can be deleted only when it has no outgoing choices.',
          'The plus on the graph adds a new chapter connected to the open chapter. The new chapter opens in the editor.',
          'The connect on the graph adds a choice from the open chapter to an existing chapter.',
          'The trash on the graph deletes a leaf chapter. You will be asked to confirm before the chapter is deleted.',
          'The graph shows the story structure and how chapters connect. It updates automatically as you add or delete chapters and choices.',
        ],
      },
      {
        heading: 'Collaborate and navigate',
        items: [
          'Choose Collaborators to manage who can work on the story. Presence markers show who is viewing or editing.',
          'Use the panel controls to collapse or expand the editor and graph.',
          'If you have unsaved title or choice changes, the page asks whether to save or discard them before you switch chapters or leave.',
        ],
      },
      {
        heading: 'Collaborator Roles',
        items: [
          'Owners can edit the story, add and remove collaborators, and delete the story.',
          'Editors can edit the story and add chapters and choices, but cannot delete the story or manage collaborators.',
          'Viewers can read the story in the editor and graph, but cannot make changes.',
          'If you are an editor or viewer, the story owner can remove your access at any time. You will be notified if that happens.',
          'You can leave a story at any time by choosing Leave story from the Collaborators menu. You will no longer have access to it after leaving.',
        ],
      },
      
      
    ],
  },
  storyReader: {
    intro: 'Read one chapter at a time and choose how the branching story continues.',
    sections: [
      {
        heading: 'Follow the story',
        items: [
          'Choose one of the buttons after a chapter to follow that choice to the next chapter.',
          'At the end of a story, choose Read again to return to its opening chapter, or Back to stories to return home.',
        ],
      },
      {
        heading: 'Reading settings and bookmarks',
        items: [
          'Use the side controls to switch light/dark mode or make the text larger or smaller. The mode change lasts only until you leave the reader.',
          'Use Bookmark to save your current reading position, go to a saved bookmark, or remove it. A saved bookmark can be resumed when you reopen the story.',
        ],
      },
      {
        heading: 'Navigate',
        items: [
          'Choose Stories in the top bar to return to the home page.',
          'The open chapter is stored in the URL, so browser Back and Forward move between chapters you have visited.',
        ],
      },
    ],
  },
  settings: {
    intro: 'Manage your account and preferences for writing and reading.',
    sections: [
      {
        heading: 'Account',
        items: [
          'Choose Change username or Change password to update your account details.',
        ],
      },
      {
        heading: 'Appearance',
        items: [
          'Choose Light mode or Dark mode to save your preferred interface color scheme.',
        ],
      },
      {
        heading: 'Writing and accessibility',
        items: [
          'Set the editor text size and width to adjust the chapter-writing area.',
          'Turn on Larger interface text to enlarge app text. Reduce motion turns off animations and follows your system setting until you change it.',
        ],
      },
    ],
  },
}
