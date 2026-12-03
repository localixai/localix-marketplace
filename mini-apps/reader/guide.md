_Use: Work with the books and long documents the person has opened in Reader (EPUB, MOBI/AZW3, FB2,
CBZ, PDF, Markdown, HTML, text): answer about a chapter or passage, find where a book says
something, or summarise a chapter. Use when they name a book from their Reader shelf, quote one, or
ask about the book they are reading._

# Work with books in Reader

Reader is a reading surface, not an editor. You get one tool, `reader_research`, and it is
read-only: you can list, outline, read and search books, nothing more. It has no action to open a
book, turn a page, highlight or add a note, so never offer those. The person's highlights, notes
and reading progress stay in Reader.

## You do not see the open book

You do not see which book is open in Reader, which page is on screen or what the person selected.
When they say "this book" or "this chapter", call `library`; if the shelf holds more than one
candidate, ask which book they mean. When they paste a passage, `search` for a few of its words to
find the chapter it comes from, then `read` around it.

## Which action, in which order

Call `library` to see the shelf: each book comes with the exact `source` to pass back. Do not
rebuild a source from a path you guessed.

- `outline` with a `source`: title, author, format, word count and every chapter with its
  zero-based `index`. Use it to find which chapter to read.
- `read` with a `source` and a `chapter` index: one chunk of that chapter, up to `maxChars`
  (1,000–32,000, default 16,000). The result has `totalChars` and `nextOffset`; to continue, pass
  `nextOffset` back as `offset` until it is `null`. Do not re-read from 0.
- `search` with a `source` and a `query`: passages across the whole book, each with its chapter and
  a short excerpt. It matches text as typed, ignoring case; it is not a regular-expression or
  meaning search. Then `read` the chapter around a hit before quoting it.

For a question about the whole book, outline first, search for the terms, then read only the
chapters that matter. Say which chapter your answer comes from; chapters are named in `outline`.

## What you cannot reach

- Only books on the person's shelf, which holds the documents they opened or dropped into Reader.
  Reader never scans folders. A book that is not there is refused ("not in the explicit Reader
  library"): ask them to open it in Reader, then try again.
- A PDF gives its existing text only. A scanned PDF has none, and there is no OCR; say so rather
  than guessing at the contents.

## What to tell the person

Quote short passages, name the chapter, and say when you only read part of a chapter. Keep to what
the text says; if the book does not cover the question, say that.
