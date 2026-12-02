Feature: Preferences and backups

  Scenario: Show status
    Given these snippets:
      | title | category | tags     |
      | Alpha | UI       | one, two |
      | Beta  | API      | two      |
    When I open "/settings"
    Then I see the region "Editor preferences"
    And I see the region "Database status"
    And I see the region "Backup tools"
    And the status "Backend" is "ok"
    And the status "Snippets" is "2"
    And the status "Tags" is "2"

  Scenario: Refresh status
    Given the library contains "Alpha"
    When I open "/settings"
    Then the status "Snippets" is "1"
    Given the library contains "Beta"
    When I choose "Refresh Database Status"
    Then the status "Snippets" is "2"

  Scenario: Use the light theme
    Given the snippet "Alpha" is open
    Then the theme is "dark" with a dark background
    And the editor background is dark
    When I open "/settings"
    And I select "Classic Slate" in "UI visual mode"
    And I choose "Save preferences"
    Then the theme is "light" with a light background
    When I open "/snippets/{id:Alpha}"
    Then the theme is "light" with a light background
    And the editor background is light

  Scenario Outline: Editor font size
    Given the stored preference "editorFontSize" is "<size>"
    When the snippet "Alpha" is open
    Then the editor font size is "<result>"

    Examples:
      | size | result |
      | 18   | 18px   |
      | 99   | 24px   |
      | 2    | 11px   |

  Scenario: Save the editor font size
    When I open "/settings"
    And I enter "20" into "Editor Font Size (px)"
    And I choose "Save preferences"
    Then I see "System preferences saved."
    When I reload the page
    Then the field "Editor Font Size (px)" contains "20"

  Scenario: Save the auto-save interval
    Given a snippet "Alpha"
    When I open "/settings"
    And I select "1 second" in "Auto-save interval"
    And I choose "Save preferences"
    And I follow the link "Workspace Playground"
    Then the snippet "Alpha" is shown
    When I replace the code with "automatic"
    Then the stored snippet "Alpha" has "automatic" as "html"

  Scenario: Switch off immediate auto-run
    When I open "/settings"
    And I switch "Immediate auto-run" off
    And I choose "Save preferences"
    And I follow the link "Workspace Playground"
    Then the checkbox "Auto-run" is off

  Scenario: Switch off word wrap
    Given the snippet "Alpha" is open
    Then long lines wrap
    When I open "/settings"
    And I switch "Editor word wrap" off
    And I choose "Save preferences"
    And I open "/snippets/{id:Alpha}"
    Then long lines scroll

  Scenario: Invalid stored preferences
    Given this browser stores "{ invalid" as "codesnippets:workspace-settings"
    When I open "/settings"
    Then the field "Editor Font Size (px)" contains "14"
    And the theme is "dark" with a dark background

  Scenario: Preferences from an older version
    Given this browser stores '{"autoRun":false,"autoSaveInterval":2,"editorFontSize":16,"wordWrap":false}' as "codesnippets:workspace-settings"
    When I open "/settings"
    Then the field "Editor Font Size (px)" contains "16"
    And the theme is "dark" with a dark background

  Scenario: Download a backup
    Given the library contains "Alpha, Beta"
    When I open "/settings"
    And I download the backup with "Download database JSON"
    Then the download "^codesnippets-\d{4}-\d{2}-\d{2}\.json$" contains "Alpha, Beta"
    And I see "Exported 2 snippets."

  Scenario: Restore a backup from a file
    Given the library contains "Alpha"
    When I open "/settings"
    And I choose the backup file with the snippet "Restored"
    And I choose "Load backup"
    Then I see "Imported 1 snippets."
    And the library is "Alpha, Restored"

  Scenario: Restore a pasted backup
    Given the library contains "Alpha"
    When I open "/settings"
    And I paste a backup with the snippet "Restored"
    And I choose "Load backup"
    Then I see "Imported 1 snippets."
    And the library is "Alpha, Restored"

  Scenario: Replace a snippet by a backup
    Given the library contains "Alpha, Beta"
    When I open "/settings"
    And I paste a backup that replaces "Alpha" with the title "Replaced"
    And I choose "Load backup"
    Then I see "Imported 1 snippets."
    And the library is "Beta, Replaced"

  Scenario: Reject an invalid backup
    When I open "/settings"
    And I enter '{"snippets":[]}' into "Paste backup JSON"
    And I choose "Load backup"
    Then I see the alert "Invalid backup payload. Check the snippet export JSON structure."
    And the server received 0 "POST" requests to "/import"

  Scenario: An import fails
    Given the server rejects "POST" requests to "/import" with "Disk full"
    When I open "/settings"
    And I paste a backup with the snippet "Restored"
    And I choose "Load backup"
    Then I see the alert "Disk full"

  Scenario: An export fails
    Given the server rejects "GET" requests to "/export" with "Not readable"
    When I open "/settings"
    And I choose "Download database JSON"
    Then I see the alert "Not readable"
