import type { Comment } from '@localixai/mini-app-sdk/ui/comments'

/**
 * The person's notes on a lesson as text to paste into the chat. `where` names the course, lesson
 * and step by id, so the agent can read that place with `learning_course` action `get`.
 */
export function commentsText(title: string, where: string, comments: Comment[]): string {
  return [
    `Review these notes for "${title}" (${where}):`,
    ...comments.map(
      (comment) => `\n> ${comment.anchor.context ?? comment.anchor.label}\n\n${comment.body}`,
    ),
  ].join('\n')
}
