Feature: Creating snippets and using templates

  @automated
  Scenario: Create from a template
    When I choose a template from the template menu
    Then the create dialog is filled from it
    When I create the snippet
    Then it is stored and opened

  @manual
  Scenario: Create a blank snippet
    When I choose "New Snippet"
    Then the create dialog contains the starter snippet

  @manual
  Scenario: Switch the template in the dialog
    When I choose another template in the create dialog
    Then all fields are replaced by that template

  @manual
  Scenario: Create without a title
    When I create a snippet with an empty title
    Then its title is "Untitled snippet"

  @manual
  Scenario: Create without a category
    When I create a snippet with an empty category
    Then its category is "Examples"

  @manual
  Scenario: Open the create dialog by address
    When I open "/snippets/new"
    Then the create dialog is open

  @automated
  Scenario: Save the current code as a template
    When I choose "Save Current as Template" and save
    Then the template is available in the menu
    And it is stored in this browser

  @manual
  Scenario: Delete a custom template
    When I delete a custom template and confirm
    Then it is removed
    And built-in templates cannot be deleted

  @automated
  Scenario: Invalid stored templates
    Given the stored templates contain invalid entries
    Then only valid templates are offered

  @manual
  Scenario Outline: Built-in templates
    Then the template "<template>" is offered
    And its CDN scripts have an exact version and an integrity hash

    Examples:
      | template              |
      | React 18 + CDN        |
      | Tailwind Grid / Bento |
      | Vue 3 + CDN           |

  @automated
  Scenario: Menu position
    Given the window is narrow
    When I open the template menu
    Then it stays inside the window

  @manual
  Scenario: Use the menu with the keyboard
    When I open the template menu
    Then its first entry has the focus
    And the arrow keys move between entries
    And "Escape" closes the menu and returns the focus

  @manual
  Scenario: Close the menu with the pointer
    When I press outside the template menu
    Then it closes

  @manual
  Scenario Outline: Close a dialog
    Given a dialog is open
    When I use <way>
    Then it closes and the focus returns to its opener

    Examples:
      | way            |
      | Escape         |
      | "Close"        |
