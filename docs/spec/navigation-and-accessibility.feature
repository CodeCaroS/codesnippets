Feature: Navigation and accessibility

  @automated
  Scenario Outline: Open a page
    When I open "<address>"
    Then <result> is shown

    Examples:
      | address        | result               |
      | /              | the workspace        |
      | /settings      | the settings         |
      | /agent-guide   | the agent guide      |
      | /import-export | the settings         |
      | /nowhere       | "Page not found"     |

  @manual
  Scenario: Open a snippet by link
    When I open "/snippets/:id"
    Then that snippet is opened
    And the workspace entry is marked in the navigation

  @manual
  Scenario: An unexpected error
    When a page fails to render
    Then the error and a link to reload the workspace are shown

  @manual
  Scenario: Use the agent guide
    When I open the agent guide
    Then endpoints, a system prompt and a cURL example are shown
    And the prompt and the example can be copied

  @manual
  Scenario: Keyboard operation
    Then every control can be reached and used with the keyboard
    And the focused control is visibly marked

  @manual
  Scenario: Names and states
    Then every control has an accessible name
    And toggles announce whether they are pressed
    And errors are announced as alerts

  @manual
  Scenario: Reduced motion
    Given the system asks for reduced motion
    Then transitions are disabled

  @manual
  Scenario: Small screens
    Given the window is 375 px wide
    Then nothing requires horizontal page scrolling
    And library, editor, preview and console are stacked

  @manual
  Scenario: Restricted browser storage
    Given the browser denies local storage
    Then the application works without stored preferences, templates and drafts

  @automated
  Scenario: Invalid server responses
    When a response does not match the contract
    Then it is rejected with an error
