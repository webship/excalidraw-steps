@whiteboard @history
Feature: Undo and redo
  As a person who sketches ideas
  I want to take back a change and bring it back
  So that a mistake costs nothing

  @critical
  Scenario: Undo and redo a drawing with the buttons
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    Then I should be able to undo
    And I should not be able to redo
    When I undo
    Then the canvas should hold 1 element
    And the canvas should hold 0 ellipses
    And I should be able to redo
    When I redo
    Then the canvas should hold 2 elements
    And I should not be able to redo

  Scenario: Undo a delete with the keyboard
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    And I delete the selection
    Then the canvas should be empty
    When I undo with the keyboard
    Then the canvas should hold 1 rectangle
    When I redo with the keyboard
    Then the canvas should be empty

  Scenario: Undo several changes, then redo them
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I draw an arrow
    And I undo 3 times
    Then the canvas should be empty
    When I redo 2 times
    Then the canvas should hold 2 elements
