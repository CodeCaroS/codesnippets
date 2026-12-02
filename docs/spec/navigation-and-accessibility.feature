Feature: Navigation and accessibility

  Scenario Outline: Open a page
    When I open "<address>"
    Then I see the heading "<heading>"

    Examples:
      | address        | heading                           |
      | /              | Sandboxed Viewport                |
      | /settings      | Preferences & Backups             |
      | /agent-guide   | Personal AI OS Integration Guide  |
      | /import-export | Preferences & Backups             |
      | /nowhere       | Page not found                    |

  Scenario: Return from an unknown page
    When I open "/nowhere"
    And I follow the link "Open workspace"
    Then I see the heading "Sandboxed Viewport"

  Scenario: Open a snippet by link
    Given the library contains "Alpha, Beta"
    When I open "/snippets/{id:Alpha}"
    Then the snippet "Alpha" is shown
    And the navigation marks "Workspace Playground"

  Scenario: An unexpected error
    Given the page module "SettingsPage" cannot be loaded
    When I open "/settings"
    Then I see the alert "Something went wrong"
    And I see "Reload workspace"

  Scenario: Use the agent guide
    When I may use the clipboard
    And I open "/agent-guide"
    Then I see "/api/v1/health"
    When I choose "Copy"
    Then the clipboard contains "Use http://localhost:3001/api/v1 as the backend base URL."
    And I see "Copied"

  Scenario: Keyboard operation
    Given the library contains "Alpha"
    And the snippet "Alpha" is open
    Then every control outside the editor is reachable with Tab and visibly focused

  Scenario Outline: Accessible in both themes
    Given the library contains "Alpha"
    And the stored preference "theme" is '"<theme>"'
    When I open "<address>"
    Then the theme is "<theme>" with a <theme> background
    And the page has no accessibility violations

    Examples:
      | address      | theme |
      | /            | dark  |
      | /            | light |
      | /settings    | dark  |
      | /settings    | light |
      | /agent-guide | dark  |
      | /agent-guide | light |

  Scenario Outline: Accessible dialogs, menus and messages
    Given the snippet "Alpha" is open
    And the server rejects "POST" requests to "/snippets" with "Broken"
    When I choose "<control>"
    Then the page has no accessibility violations

    Examples:
      | control        |
      | New Snippet    |
      | Templates      |
      | metadata.json  |
      | Favorite Alpha |

  Scenario: Reduced motion
    Given the system asks for reduced motion
    When the snippet "Alpha" is open
    Then no element has a transition

  Scenario: Small screens
    Given the window is 375 by 812
    When the snippet "Alpha" is open
    Then the page needs no horizontal scrolling
    And library, editor, preview and console are stacked

  Scenario: Restricted browser storage
    Given this browser denies local storage
    When the snippet "Alpha" is open
    And I replace the code with "works"
    And I choose "Save"
    Then the stored snippet "Alpha" has "works" as "html"

  Scenario Outline: Invalid server responses
    Given the server answers "/snippets" with '<body>'
    When I open "/"
    Then I see the alert "<message>"

    Examples:
      | body                                                  | message             |
      | {"data":[{"id":"x"}],"total":1,"page":1,"pageSize":1} | an unexpected shape |
      | not json                                              | not valid JSON      |
