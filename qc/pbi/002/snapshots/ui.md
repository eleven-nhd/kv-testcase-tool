# Cây accessibility, engine chụp

Đây là hành vi hiện tại của app: dùng để đặt locator, **không** dùng làm kỳ vọng.

## / (sau reset)

```yaml
- heading "Bookshelf" [level=1]
- text: Title
- textbox "Title"
- text: Author
- textbox "Author"
- text: Year
- textbox "Year"
- paragraph:
  - button "Add book"
- alert
- heading "Books (0)" [level=2]
- list
```

## / (có dữ liệu mẫu)

```yaml
- heading "Bookshelf" [level=1]
- text: Title
- textbox "Title"
- text: Author
- textbox "Author"
- text: Year
- textbox "Year"
- paragraph:
  - button "Add book"
- alert
- heading "Books (2)" [level=2]
- list:
  - listitem:
    - text: Dune — Frank Herbert (1965)
    - button "Delete Dune": Delete
  - listitem:
    - text: Emma — Jane Austen
    - button "Delete Emma": Delete
```
