@whiteboard @drawing
Feature: Drawing on the board
  As a person who sketches ideas
  I want to draw shapes, arrows and text
  So that I can put a plan on the board

  @critical
  Scenario: Draw a rectangle, an ellipse and an arrow
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I draw an arrow
    Then the canvas should hold 3 elements
    And the canvas should hold 1 rectangle
    And the canvas should hold 1 ellipse
    And the canvas should hold 1 arrow
    And the "Selection" tool should be active

  Scenario: Draw the other shapes and a free-hand stroke
    Given I am on the whiteboard
    When I draw a diamond
    And I draw a line
    And I draw a free-hand stroke
    Then the canvas should hold 1 diamond
    And the canvas should hold 1 line
    And the canvas should hold 1 drawing
    And the canvas should hold 3 elements

  Scenario: Draw at a given place
    Given I am on the whiteboard
    When I draw a rectangle from 400, 200 to 560, 300
    Then the canvas should hold 1 rectangle

  Scenario: Pick a tool from the toolbar
    Given I am on the whiteboard
    When I pick the "Rectangle" tool
    Then the "Rectangle" tool should be active
    When I pick the "Selection" tool
    Then the "Selection" tool should be active

  Scenario: Add a text
    Given I am on the whiteboard
    When I add the text "Plan for the week"
    Then the canvas should show the text "Plan for the week"
    And the canvas should hold 1 text element
    And the canvas should not show the text "Draft"

  Scenario: Label shapes and connect them with an arrow
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I label the rectangle "Start"
    And I label the ellipse "Finish"
    And I connect the rectangle to the ellipse with an arrow
    Then the rectangle should be labelled "Start"
    And the ellipse should be labelled "Finish"
    And an arrow should connect the rectangle to the ellipse
    And the canvas should hold 5 elements
