@must-fail
Feature: Selection, history and file assertions that must fail
  Each scenario asserts something that is not true on the board; its last step must fail with the message its
  description announces and a hint. tests/check-must-fail.js runs them (with a short wait: WHITEBOARD_WAIT=5).

  Scenario: The wrong number selected
    Fails with: 2 elements should be selected, not 1.
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I select the rectangle
    Then 2 elements should be selected

  Scenario: Something selected
    Fails with: Nothing should be selected.
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    Then nothing should be selected

  Scenario: The wrong element selected
    Fails with: The ellipse should be selected.
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I select the rectangle
    Then the ellipse should be selected

  Scenario: Deleting with nothing selected
    Fails with: Nothing is selected to delete.
    Given I am on the whiteboard
    When I draw a rectangle
    And I select nothing
    And I delete the selection

  Scenario: An action the side panel does not have
    Fails with: The side panel has no "Lock" action.
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    And I use the "Lock" action

  Scenario: The wrong place
    Fails with: The rectangle should be at 0, 0.
    Given I am on the whiteboard
    When I draw a rectangle from 400, 200 to 560, 300
    Then the rectangle should be at 0, 0

  Scenario: Redo with nothing undone
    Fails with: The "Redo" button should be enabled.
    Given I am on the whiteboard
    When I draw a rectangle
    Then I should be able to redo

  Scenario: Undo on a new board
    Fails with: There is nothing to undo: the "Undo" button is disabled.
    Given I am on the whiteboard
    When I undo

  Scenario: The wrong kind of file
    Fails with: should be an SVG image.
    Given I am on the whiteboard
    When I draw a rectangle
    And I export the drawing as PNG
    Then the saved file should be an SVG image

  Scenario: A text the image does not show
    Fails with: The exported image should show the text "Tomorrow".
    Given I am on the whiteboard
    When I add the text "Today"
    And I export the drawing as SVG
    Then the exported image should show the text "Tomorrow"

  Scenario: An image that does not carry the drawing
    Fails with: should carry the drawing.
    Given I am on the whiteboard
    When I draw a rectangle
    And I export the drawing as PNG
    Then the exported image should carry the drawing

  Scenario: The wrong count in a saved drawing
    Fails with: should hold 4 elements, but it holds 1.
    Given I am on the whiteboard
    When I draw a rectangle
    And I save the drawing to a file
    Then the saved drawing should hold 4 elements

  Scenario: A file that is not there
    Fails with: The file "no-such-plan.json" was not found.
    Given I am on the whiteboard
    When I open the drawing file "no-such-plan.json"
