@must-fail
Feature: Board and drawing assertions that must fail
  Each scenario asserts something that is not true on the board; its last step must fail with the message its
  description announces and a hint. tests/check-must-fail.js runs them (with a short wait: WHITEBOARD_WAIT=5).

  Scenario: Too many elements
    Fails with: The canvas should hold 2 elements, but it holds 1.
    Given I am on the whiteboard
    When I draw a rectangle
    Then the canvas should hold 2 elements

  Scenario: The wrong kind
    Fails with: The canvas should hold 1 ellipse, but it holds 0.
    Given I am on the whiteboard
    When I draw a rectangle
    Then the canvas should hold 1 ellipse

  Scenario: An empty canvas that is not empty
    Fails with: The canvas should be empty.
    Given I am on the whiteboard
    When I draw a diamond
    Then the canvas should be empty

  Scenario: A text that is not there
    Fails with: The canvas should show the text "Tomorrow".
    Given I am on the whiteboard
    When I add the text "Today"
    Then the canvas should show the text "Tomorrow"

  Scenario: A text that is there
    Fails with: The canvas should not show the text "Today".
    Given I am on the whiteboard
    When I add the text "Today"
    Then the canvas should not show the text "Today"

  Scenario: A menu item the board menu does not offer
    Fails with: The board menu should offer "Print".
    Given I am on the whiteboard
    Then the board menu should offer "Print"

  Scenario: A menu item it offers
    Fails with: The board menu should not offer "Open".
    Given I am on the whiteboard
    Then the board menu should not offer "Open"

  Scenario: A tool that is not on
    Fails with: The "Rectangle" tool should be active.
    Given I am on the whiteboard
    Then the "Rectangle" tool should be active

  Scenario: A tool the toolbar does not have
    Fails with: The toolbar has no tool "Laser".
    Given I am on the whiteboard
    When I pick the "Laser" tool

  Scenario: A label that is not there
    Fails with: The rectangle should be labelled "Finish".
    Given I am on the whiteboard
    When I draw a rectangle
    And I label the rectangle "Start"
    Then the rectangle should be labelled "Finish"

  Scenario: An arrow that connects nothing
    Fails with: No arrow connects the rectangle to the ellipse.
    Given I am on the whiteboard
    When I draw a rectangle
    And I draw an ellipse
    And I draw an arrow
    Then an arrow should connect the rectangle to the ellipse

  Scenario: A dialog that is not open
    Fails with: The "Clear canvas" dialog did not open.
    Given I am on the whiteboard
    Then the "Clear canvas" board dialog should be open

  Scenario: A dialog that does not say it
    Fails with: The board dialog should say "Delete everything".
    Given I am on the whiteboard
    When I draw a rectangle
    And I choose "Reset the canvas" in the board menu
    Then the board dialog should say "Delete everything"

  Scenario: A style option that is not chosen
    Fails with: the "Stroke style" of the selection should be "Dotted".
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    Then the "Stroke style" of the selection should be "Dotted"

  Scenario: An option a group does not have
    Fails with: "Stroke style" has no option "Wavy".
    Given I am on the whiteboard
    When I draw a rectangle
    And I select the rectangle
    When I set the "Stroke style" of the selection to "Wavy"

  Scenario: The wrong zoom
    Fails with: The zoom should be 150%.
    Given I am on the whiteboard
    Then the zoom should be 150%

  Scenario: Erasing what is not there
    Fails with: The canvas holds no ellipse.
    Given I am on the whiteboard
    When I draw a rectangle
    And I erase the ellipse
