Feature: Editing snippets
  Edits are never lost or silently overwritten.

  Background:
    Given the snippet "Alpha" is open

  Scenario Outline: Edit code
    When I choose "<tab>"
    And I replace the code with "<code>"
    And I choose "Save"
    Then the stored snippet "Alpha" has "<code>" as "<field>"

    Examples:
      | tab        | field      | code         |
      | index.html | html       | <b>new</b>   |
      | styles.css | css        | b { top: 0 } |
      | script.js  | javascript | let a = 1;   |

  Scenario Outline: Edit metadata
    When I choose "metadata.json"
    And I enter "<text>" into "<label>"
    And I choose "Save"
    Then the stored snippet "Alpha" has "<stored>" as "<field>"

    Examples:
      | label                                      | field       | text                | stored              |
      | Snippet Title                              | title       | Renamed             | Renamed             |
      | Category Folder                            | category    | Tools               | Tools               |
      | Tags (comma separated)                     | tags        | Beta, alpha         | alpha,beta          |
      | Project Description / Agent Prompt Context | description | Explains            | Explains            |
      | Source / Inspiration URL                   | sourceUrl   | https://example.com | https://example.com |

  Scenario: Edit the favorite state
    When I choose "metadata.json"
    And I switch "Favorite" on
    And I choose "Save"
    Then the stored snippet "Alpha" has "true" as "favorite"

  Scenario: Saved and unsaved state
    Then I see "SAVED"
    When I replace the code with "changed"
    Then I see "UNSAVED"
    When I choose "Save"
    Then I see "SAVED"

  Scenario: Save sends the version tag
    Given the snippet "Alpha" gets "other" as "description" elsewhere
    When I replace the code with "mine"
    And I choose "Save"
    Then I see the alert "This snippet changed elsewhere since you opened it."
    And the stored snippet "Alpha" has "<p>one</p>" as "html"

  Scenario Outline: Save with the keyboard
    When I replace the code with "by key"
    And I press "<keys>"
    Then the stored snippet "Alpha" has "by key" as "html"
    And I see "SAVED"

    Examples:
      | keys      |
      | Control+s |
      | Meta+s    |

  Scenario: Nothing to save
    When I press "Control+s"
    Then the server received 0 "PATCH" requests to "/snippets"

  Scenario: A title is required
    When I choose "metadata.json"
    And I enter "  " into "Snippet Title"
    And I choose "Save"
    Then I see the alert "Not saved: a title is required."
    And the server received 0 "PATCH" requests to "/snippets"

  Scenario: Clear the source URL
    When I choose "metadata.json"
    And I enter "https://example.com" into "Source / Inspiration URL"
    And I choose "Save"
    Then the stored snippet "Alpha" has "https://example.com" as "sourceUrl"
    When I enter "" into "Source / Inspiration URL"
    And I choose "Save"
    Then the stored snippet "Alpha" has "" as "sourceUrl"

  Scenario: A save fails
    Given the server rejects "PATCH" requests to "/snippets" with "Database is locked"
    When I replace the code with "mine"
    And I choose "Save"
    Then I see the alert "Not saved: Database is locked"
    And the code is "mine"
    And I see "UNSAVED"

  Scenario: Text typed during a save
    Given the answer to the next "PATCH" request to "/snippets" is held back
    When I replace the code with "first"
    And I press "Control+s"
    Then the stored snippet "Alpha" has "first" as "html"
    When I replace the code with "second"
    And the held answer arrives
    Then the code is "second"
    And I see "UNSAVED"
    When I choose "Save"
    Then the stored snippet "Alpha" has "second" as "html"

  Scenario Outline: Automatic save does not change what is being typed
    When I choose "metadata.json"
    And I select "1s" in "Autosave"
    And I enter "" into "<label>"
    And I type "<first>" into "<label>"
    And I wait 1800 ms
    And I type "<second>" into "<label>"
    Then the stored snippet "Alpha" has "<stored>" as "<field>"
    And the field "<label>" contains "<first><second>"
    And I see "SAVED"

    Examples:
      | label                  | field | first     | second  | stored           |
      | Snippet Title          | title | My 1      | st name | My 1st name      |
      | Tags (comma separated) | tags  | zebra, an | imation | animation,zebra  |

  Scenario: A title that ends with a space for a moment
    When I choose "metadata.json"
    And I select "1s" in "Autosave"
    And I enter "My " into "Snippet Title"
    And I wait 1800 ms
    And I type "name" into "Snippet Title"
    Then the stored snippet "Alpha" has "My name" as "title"

  Scenario: Saving does not reload the library
    When I replace the code with "changed"
    And I choose "Save"
    Then I see "SAVED"
    And the server received 2 "GET" requests to "/snippets"
    And the server received 1 "GET" request to "/categories"
    And the server received 1 "GET" request to "/tags"

  Scenario: Saving new tags reloads the filters
    When I choose "metadata.json"
    And I enter "fresh" into "Tags (comma separated)"
    And I choose "Save"
    Then I see "SAVED"
    And the server received 2 "GET" requests to "/tags"
    And the server received 2 "GET" requests to "/categories"

  Scenario Outline: Automatic save
    When I select "<option>" in "Autosave"
    And I replace the code with "automatic"
    Then the stored snippet "Alpha" has "automatic" as "html"
    And I see "SAVED"

    Examples:
      | option |
      | 1s     |
      | 2s     |
      | 5s     |
      | 10s    |

  Scenario: Manual save only
    When I select "Manual" in "Autosave"
    And I replace the code with "manual"
    And I wait 2500 ms
    Then the server received 0 "PATCH" requests to "/snippets"
    And I see "UNSAVED"

  Scenario: Automatic save does not loop on errors
    Given the server rejects "PATCH" requests to "/snippets" with "Broken"
    When I select "1s" in "Autosave"
    And I replace the code with "fails"
    Then I see the alert "Not saved: Broken"
    When I choose "Dismiss"
    And I wait 3000 ms
    Then no alert is shown

  Scenario: Drafts survive switching snippets
    Given the library contains "Beta"
    And I return to the window
    When I replace the code with "draft"
    And I select the snippet "Beta"
    Then the code is "<p>Beta</p>"
    When I select the snippet "Alpha"
    Then the code is "draft"
    And I see "UNSAVED"

  Scenario: Drafts survive leaving the page
    When I replace the code with "draft"
    And I follow the link "Preferences & Backups"
    Then I see the heading "Preferences & Backups"
    When I follow the link "Workspace Playground"
    Then the code is "draft"
    And I see "UNSAVED"

  Scenario: Drafts survive reloading
    When I replace the code with "draft"
    And I reload the page
    Then the code is "draft"
    And I see "UNSAVED"

  Scenario: A damaged draft is ignored
    Given this browser stores '{"base":{},"draft":"broken"}' as "codesnippets:draft:{id:Alpha}"
    When I reload the page
    Then the code is "<p>one</p>"
    And I see "SAVED"

  Scenario: Discard edits
    When I replace the code with "draft"
    And I accept the next question
    And I choose "Discard"
    Then the question was "Discard your unsaved changes?"
    And the code is "<p>one</p>"
    And I see "SAVED"

  Scenario: Keep edits instead of discarding
    When I replace the code with "draft"
    And I reject the next question
    And I choose "Discard"
    Then the code is "draft"

  Scenario: Adopt changes made elsewhere
    Given the snippet "Alpha" gets "<p>theirs</p>" as "html" elsewhere
    When I return to the window
    Then the code is "<p>theirs</p>"
    And the preview shows "theirs"
    And I see "SAVED"

  Scenario: Detect a conflict
    When I replace the code with "mine"
    And the snippet "Alpha" gets "<p>theirs</p>" as "html" elsewhere
    And I return to the window
    Then I see the alert "This snippet changed elsewhere since you opened it."
    And the code is "mine"
    And the button "Load latest" is enabled
    And the button "Overwrite with mine" is enabled
    And the button "Save" is disabled

  Scenario: Overwrite with mine
    When I replace the code with "mine"
    And the snippet "Alpha" gets "<p>theirs</p>" as "html" elsewhere
    And I choose "Save"
    And I choose "Overwrite with mine"
    Then the stored snippet "Alpha" has "mine" as "html"
    And I see "SAVED"
    And no alert is shown

  Scenario: Load latest
    When I replace the code with "mine"
    And the snippet "Alpha" gets "<p>theirs</p>" as "html" elsewhere
    And I choose "Save"
    And I choose "Load latest"
    Then the code is "<p>theirs</p>"
    And I see "SAVED"
    And the stored snippet "Alpha" has "<p>theirs</p>" as "html"

  Scenario: Detect an import with unchanged dates
    When I replace the code with "mine"
    And a backup with unchanged dates replaces "html" of "Alpha" with "<p>corrected</p>"
    And I return to the window
    Then I see the alert "This snippet changed elsewhere since you opened it."
    And the code is "mine"
    And the stored snippet "Alpha" has "<p>corrected</p>" as "html"

  Scenario: Favorite changes do not cause a conflict
    When I replace the code with "mine"
    And the snippet "Alpha" gets "true" as "favorite" elsewhere
    And I return to the window
    Then the button "Favorite Alpha" is pressed
    And no alert is shown
    When I choose "Save"
    Then the stored snippet "Alpha" has "mine" as "html"
    And the stored snippet "Alpha" has "true" as "favorite"

  Scenario: Late responses
    Given the answer to the next "GET" request to "/snippets/{id:Alpha}" is held back
    When I return to the window
    And I replace the code with "newer"
    And I choose "Save"
    Then I see "SAVED"
    When the held answer arrives
    Then the code is "newer"
    And I see "SAVED"

  Scenario: Unavailable snippet
    When I open "/snippets/missing"
    Then I see the alert "Snippet not found"
    When I choose "Back to library"
    Then the snippet "Alpha" is shown
