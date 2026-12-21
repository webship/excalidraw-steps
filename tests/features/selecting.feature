@whiteboard @selecting
Feature: Selecting and deleting
  As a person who sketches ideas
  I want to pick elements and take them away
  So that I can tidy the board

  @critical
  Scenario: Select a shape and delete it with the Delete key
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I select the rectangle
    Then the rectangle should be selected
    And 1 element should be selected
    When I delete the selection
    Then the canvas should hold 0 rectangles
    And the canvas should hold 1 element

  Scenario: Delete with the side panel's action
    Given I am on the whiteboard
    When I draw an arrow
    And I add the text "Remove me"
    And I select the text "Remove me"
    And I use the "Delete" action
    Then the canvas should not show the text "Remove me"
    And the canvas should hold 1 arrow

  Scenario: Select several, everything, and nothing
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I draw a diamond
    And I select the rectangle
    And I also select the diamond
    Then 2 elements should be selected
    When I select everything
    Then 3 elements should be selected
    When I select nothing
    Then nothing should be selected

  Scenario: Duplicate and move the selection
    Given I am on the whiteboard
    When I draw a rectangle from 400, 200 to 560, 300
    And I select the rectangle
    And I use the "Duplicate" action
    Then the canvas should hold 2 rectangles
    When I drag the selection 40 pixels down
    Then 1 element should be selected
    And the rectangle should be at 410, 250

  Scenario: Delete everything
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an arrow
    And I add the text "Gone"
    And I select everything
    And I delete the selection
    Then the canvas should be empty
