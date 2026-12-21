@whiteboard @files
Feature: Files
  As a person who sketches ideas
  I want to export images, save my drawing and open it again
  So that I can share it and keep working on it

  @critical
  Scenario: Export the drawing as a PNG image
    Given I am on the whiteboard
    When I draw a rectangle
    And I export the drawing as PNG
    Then the saved file should be a PNG image
    And the downloaded file name should contain ".png"
    And the exported image should not carry the drawing

  Scenario: Export the drawing as an SVG image with its text
    Given I am on the whiteboard
    When I draw an ellipse
    And I add the text "Ship it"
    And I export the drawing as SVG
    Then the saved file should be an SVG image
    And the exported image should show the text "Ship it"
    And the exported image should not show the text "Draft"
    When I close the board dialog
    Then the "Export image" board dialog should not be open

  Scenario: A PNG image can carry the drawing
    Given I am on the whiteboard
    When I draw a diamond
    And I export the drawing as PNG with "Embed scene" on
    Then the saved file should be a PNG image
    And the exported image should carry the drawing

  Scenario: Save the drawing to a file
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an arrow
    And I add the text "Saved"
    And I save the drawing to a file
    Then the saved file should be a drawing file
    And the saved drawing should hold 3 elements
    And the saved drawing should hold 1 rectangle

  @critical
  Scenario: Open a drawing file on an empty board
    Given I am on the whiteboard
    When I open the drawing file "weekly-plan.json"
    Then the canvas should hold 7 elements
    And the canvas should hold 2 rectangles
    And the rectangle should be labelled "Friday"
    And an arrow should connect the rectangle to the rectangle
    And the canvas should show the text "Weekly plan"

  Scenario: Opening a file over a drawing replaces it
    Given I am on the whiteboard
    When I draw a diamond
    And I open the drawing file "weekly-plan.json"
    Then the canvas should hold 0 diamonds
    And the canvas should hold 7 elements

  Scenario: A file that is not a drawing is refused
    Given I am on the whiteboard
    When I open the drawing file "not-a-drawing.json"
    Then the "Error" board dialog should be open
    And the board dialog should say "invalid file"
    And the canvas should be empty
