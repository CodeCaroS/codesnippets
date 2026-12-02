Feature: Editing snippets
  Edits are never lost or silently overwritten.

  Background:
    Given a snippet is open

  @automated
  Scenario Outline: Edit each part
    When I choose the tab "<tab>"
    Then I can edit the <part>

    Examples:
      | tab           | part                                                         |
      | index.html    | HTML                                                         |
      | styles.css    | CSS                                                          |
      | script.js     | JavaScript                                                   |
      | metadata.json | title, category, tags, description, source URL and favorite  |

  @automated
  Scenario: Saved and unsaved state
    When I change the snippet
    Then "UNSAVED" is shown
    When the change is saved
    Then "SAVED" is shown

  @automated
  Scenario: Save with the button
    When I change the snippet and choose "Save"
    Then the change is sent with the version tag of the edited version

  @manual
  Scenario Outline: Save with the keyboard
    When I press "<keys>"
    Then the snippet is saved and the browser dialog does not open

    Examples:
      | keys   |
      | Ctrl+S |
      | Cmd+S  |

  @manual
  Scenario: Nothing to save
    Given nothing is unsaved
    When I press "Ctrl+S"
    Then no request is sent

  @manual
  Scenario: A title is required
    When I clear the title and save
    Then "Not saved: a title is required." is shown

  @manual
  Scenario: Clear the source URL
    Given the snippet has a source URL
    When I clear it and save
    Then the snippet has no source URL

  @automated
  Scenario: A save fails
    When the server rejects a save
    Then the reason is shown
    And my edits remain

  @automated
  Scenario: Text typed during a save
    Given a save is running
    When I keep typing and the save succeeds
    Then the later text remains and is unsaved

  @manual
  Scenario Outline: Automatic save
    Given automatic save is set to <seconds> seconds
    When I stop typing for <seconds> seconds
    Then the snippet is saved

    Examples:
      | seconds |
      | 1       |
      | 2       |
      | 5       |
      | 10      |

  @manual
  Scenario: Manual save only
    Given automatic save is set to "Manual"
    When I stop typing
    Then nothing is saved automatically

  @manual
  Scenario: Automatic save does not loop on errors
    Given an automatic save failed
    When I do not edit further
    Then it is not repeated

  @automated
  Scenario: Drafts survive switching snippets
    Given I have unsaved edits
    When I open another snippet and return
    Then my edits are restored as unsaved

  @manual
  Scenario: Drafts survive leaving and reloading the page
    Given I have unsaved edits
    When I open the settings or reload the page and return
    Then my edits are restored as unsaved

  @manual
  Scenario: A damaged draft is ignored
    Given the stored draft is invalid
    When I open the snippet
    Then the server version is shown

  @manual
  Scenario: Discard edits
    Given I have unsaved edits
    When I choose "Discard" and confirm
    Then the last known server version is shown

  @automated
  Scenario: Adopt changes made elsewhere
    Given nothing is unsaved
    When a newer server version is loaded
    Then it is shown

  @automated
  Scenario: Detect a conflict
    Given I have unsaved edits
    When the content changed elsewhere
    Then my edits remain
    And I can choose "Load latest" or "Overwrite with mine"
    And normal saving is disabled

  @automated
  Scenario: Overwrite with mine
    Given a conflict is shown
    When I choose "Overwrite with mine"
    Then my version is saved with the version tag of the latest version

  @manual
  Scenario: Load latest
    Given a conflict is shown
    When I choose "Load latest"
    Then the server version replaces my edits

  @automated
  Scenario: Favorite changes do not cause a conflict
    Given I have unsaved edits
    When only the favorite state changed elsewhere
    Then my edits are kept and no conflict is shown

  @automated
  Scenario: Late responses
    When a response older than the edited version arrives
    Then it is ignored

  @manual
  Scenario: Unavailable snippet
    When I open the address of a deleted snippet
    Then the error and "Back to library" are shown
