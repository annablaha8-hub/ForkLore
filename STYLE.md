# Style Guides & Naming
Each coding language has its own style guide. We do not need to follow it exactly, but the important rules are listed below. 
# Naming
Names should convey intent of the variable and should be useful to the reader in understanding the code. 
- Example: totalNumStudents vs total
## Java Code Style: Mostly Follow [Google Java Style Guide](https://google.github.io/styleguide/javaguide.html) 
1. File Name: the file name consists of the case-sensitive name of the top-level class, plus the .java extension.
2. File Structure: 
    - Package declaration
    - Imports
    - Exactly one top-level class declaration
3. Imports: no wildcard imports
4. Class Declaration: Exactly one top-level class declaration
5. Braces: Braces are used with if, else, for, do and while statements, even when the body is empty or contains only a single statement.
6. One statement per line: Each statement is followed by a line break.
7. Column Limit: keep code lines around 100 characters or less
8. Line Breaks: break line at appropriate places (keep commas next to tokens, parentheses next to method names, etc.)
9. One variable per declaration
10. Local variables are declared when needed 
11. Naming Conventions:
    - `UpperCamelCase`: Classes, interfaces, enums, annotations.
    - `lowerCamelCase`: Methods, fields, local variables, parameters.
    - `UPPER_SNAKE_CASE`: Constants (`static final` fields).
12. Comments indented the same as surrounding code
13. Use indentation where appropriate (nested loops, line breaks in middle of code, etc.)

## React Style Guide: Mostly Follow [React Style Guide](https://developer.dynatrace.com/develop/reference/react-style-guide/)
1. Only include one React component per file
3. Use upper camel case for filenames and React Components 
4. Use lower camel case for instances and react hooks
5. Use `alt` prop in images when applicable 
6. Wrap tags in parentheses when they span more than one line
7. Self-close tags that have no children

## SQL Style Guide: Mostly Follow [Mozilla SQL Style Guide](https://docs.telemetry.mozilla.org/concepts/sql_style)
1. Reserved Words: Always use uppercase for reserved keywords like `SELECT`, `WHERE`, or `AS`.
2. Variable Names: 
    - Use lower case names with underscores, such as first_name. Do not use camelCase
    - Names must begin with a letter and may not end in an underscore.
   - Only use letters, numbers, and underscores in variable names.
3. Left Align Root Keywords
4. Root keywords should be on their own line
5. If parentheses span multiple lines:
    - The opening parenthesis should terminate the line.
    - The closing parenthesis should be lined up under the first character of the line that starts the multi-line construct.
    - The contents of the parentheses should be indented one level.