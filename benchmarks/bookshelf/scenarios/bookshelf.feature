Feature: Managing my bookshelf

  Background:
    Given I open the Bookshelf page
    And the shelf has no books

  Scenario: Add a book with title, author and year
    When I add a book titled "Dune" by "Frank Herbert" published in 1965
    Then the list shows "Dune — Frank Herbert (1965)"
    And the heading shows that the shelf has 1 book

  Scenario: Add a book without a year
    When I add a book titled "Emma" by "Jane Austen" without a year
    Then the list shows "Emma — Jane Austen" without any year in brackets

  Scenario: The form is cleared after adding a book
    When I add a book titled "Dune" by "Frank Herbert"
    Then the Title and Author fields are empty again

  Scenario: Adding a book without a title is refused
    When I fill in the author "Frank Herbert" but leave the title empty and press Add book
    Then an error message about the title is shown
    And the shelf still has no books

  Scenario: Counting books
    When I add a book titled "Dune" by "Frank Herbert"
    And I add a book titled "Emma" by "Jane Austen"
    Then the heading shows that the shelf has 2 books

  Scenario: Deleting the second book keeps the first one
    Given I have added "Dune" by "Frank Herbert" and then "Emma" by "Jane Austen"
    When I delete "Emma"
    Then only "Dune — Frank Herbert" remains in the list
    And the heading shows that the shelf has 1 book

  Scenario Outline: Year validation
    When I add a book titled "Test" by "Author" published in <year>
    Then the outcome is: <outcome>

    Examples:
      | year | outcome                            |
      | 1000 | the book appears in the list       |
      | 999  | an error message about the year is shown |
