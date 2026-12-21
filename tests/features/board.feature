@whiteboard @board
Feature: The whiteboard
  As a person who sketches ideas
  I want an empty board with its tools and menu
  So that I can start drawing at once

  @critical
  Scenario: The board opens empty, with the Selection tool on
    Given I am on the whiteboard
    Then the whiteboard should be ready
    And the canvas should be empty
    And the "Selection" tool should be active
    And I should not be able to undo
    And I should not be able to redo

  Scenario: The board menu offers the file and canvas actions
    Given I am on the whiteboard
    Then the board menu should offer "Open"
    And the board menu should offer "Save to..."
    And the board menu should offer "Export image..."
    And the board menu should offer "Reset the canvas"
    And the board menu should not offer "Print"

  Scenario: Resetting the canvas asks first, and Cancel keeps the drawing
    Given I am on the whiteboard
    When I draw a rectangle
    And I choose "Reset the canvas" in the board menu
    Then the "Clear canvas" board dialog should be open
    And the board dialog should say "This will clear the whole canvas"
    When I press "Cancel" in the board dialog
    Then the "Clear canvas" board dialog should not be open
    And the canvas should hold 1 rectangle

  Scenario: Resetting the canvas clears it
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I reset the canvas
    Then the canvas should be empty

  Scenario: The drawing stays in the browser after a reload
    Given I am on the whiteboard
    When I draw a rectangle
    And I add the text "Kept after a reload"
    And I reload the whiteboard
    Then the canvas should hold 2 elements
    And the canvas should show the text "Kept after a reload"
