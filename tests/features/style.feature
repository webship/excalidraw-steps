@whiteboard @style
Feature: The look of the drawing and the view
  The side panel styles the selection, the zoom buttons change the view, the lock keeps a tool on, and the eraser
  removes what it touches.

  Scenario: Style a rectangle with a dashed edge
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    Then the "Stroke style" of the selection should be "Solid"
    When I set the "Stroke style" of the selection to "Dashed"
    And I set the "Edges" of the selection to "Sharp"
    Then the "Stroke style" of the selection should be "Dashed"
    And the "Edges" of the selection should be "Sharp"

  Scenario: Zoom in, out and back
    Given I am on the whiteboard
    Then the zoom should be 100%
    When I zoom in
    Then the zoom should be 110%
    When I zoom out
    And I zoom out
    Then the zoom should be 90%
    When I reset the zoom
    Then the zoom should be 100%

  Scenario: Keep the tool to draw several shapes, then erase one
    Given I am on the whiteboard
    When I keep the tool after drawing
    And I draw a rectangle
    Then the "Rectangle" tool should be active
    When I stop keeping the tool after drawing
    And I draw an ellipse
    Then the canvas should hold 2 elements
    When I erase the rectangle
    Then the canvas should hold 1 element
    And the canvas should hold 1 ellipse
