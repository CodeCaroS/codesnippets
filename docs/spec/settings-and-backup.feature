Feature: Preferences and backups

  @automated
  Scenario: Show status
    When I open "/settings"
    Then preferences, database status and backup tools are shown
    And the number of snippets and tags is shown

  @manual
  Scenario: Refresh status
    When I choose "Refresh Database Status"
    Then health and counts are loaded again

  @manual
  Scenario Outline: Preferences take effect
    When I set <preference> and save
    Then <effect>
    And the preference survives a reload

    Examples:
      | preference              | effect                                     |
      | the dark theme          | the application is dark                    |
      | the light theme         | the application and editor are light       |
      | the editor font size    | the editor uses it, limited to 11 to 24 px |
      | the auto-save interval  | edits are saved after it                   |
      | immediate auto-run      | the preview follows edits                  |
      | editor word wrap        | long lines wrap                            |

  @automated
  Scenario: Invalid stored preferences
    Given the stored preferences are invalid
    Then defaults are used

  @automated
  Scenario: Preferences from an older version
    Given the stored preferences have no theme
    Then the dark theme is used and the other values are kept

  @manual
  Scenario: Download a backup
    When I choose "Download database JSON"
    Then a file "codesnippets-<date>.json" with all snippets is downloaded

  @manual
  Scenario Outline: Restore a backup
    When I provide a valid backup as <source> and choose "Load backup"
    Then its snippets are imported and the count is shown
    And snippets with the same ID are replaced
    And all other snippets stay

    Examples:
      | source       |
      | a file       |
      | pasted text  |

  @automated
  Scenario: Reject an invalid backup
    When I load an invalid backup
    Then "Invalid backup payload. Check the snippet export JSON structure." is shown
    And nothing is sent to the server

  @manual
  Scenario: A backup request fails
    When export or import fails
    Then the reason is shown
