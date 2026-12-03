# Learning Studio

Learning Studio turns Localix into a file-authored course builder and a focused study workspace.

![A course open in Learning Studio](docs/assets/course--2026-10-08.png)

Courses belong to projects. One project may contain several courses and open several course tabs,
but its library, progress, and files are never visible from another project.

The agent authors a normal hierarchy with ordinary file tools:

```text
course.json
modules/<module>/module.json
modules/<module>/lessons/<lesson>/lesson.json
modules/<module>/lessons/<lesson>/steps/<step>/step.json
modules/<module>/lessons/<lesson>/steps/<step>/content.md
```

Drafts live under the workspace `.localix/learning-drafts`. The final `learning_course` activation
validates every manifest, relative reference, id, Markdown file, and theory → testing → practice
sequence. Only a valid bundle is atomically imported into the host-owned project data directory; the
tool returns its canonical manifest path.

This means a malformed lesson never forces the agent to resend a giant JSON payload: it reads the
reported file, repairs it with `Edit`, and activates the same root manifest again. Stable ids
preserve compatible learner progress when a course is adapted.

Ready lessons use a learner-paced sequence shown across the top of the reader. Only the current step
is visible, and future steps and lessons remain locked until their predecessors are complete. Quiz
questions are separate steps: the authoring guide recommends 3–7, and validation caps quiz questions
at 10 per lesson. Wrong answers keep the correct option hidden and expose an explicit retry action.
Options have a stable shuffled display order. Quiz correctness is checked by the backend, and lesson
scores preserve first-attempt results across retries and reloads. Practice solutions are saved
before the host wakes the tutor in the project's chat. The tutor records criterion-based Markdown
feedback; a passing review unlocks continuation.

Courses always prepare complete modules. The first module is ready at activation; later modules
remain outlined. Halfway through a module, or when its last lesson opens, the next module begins
preparing automatically through the same host wake port. A durable claim prevents duplicate
requests; failures retry with a bounded backoff. An open pending lesson refreshes when ready. The
open course and the library hear each change the agent makes through `learning_course` — a review, a
move, an activation — from a live store feed over the project's Learning data, and re-read that
project's courses. A visible view uses a one-minute fallback poll only when that feed is
unavailable.

The course library can export a validated bundle as one `.localix-course` file and import it into a
different project. The portable file contains only manifest-reachable course material—never
progress, comments, or unrelated files copied into the course directory.

The agent reads a course, a lesson or a step with `learning_course` action `get`; a
`localix://resource/learning/<course-id>/...` link opens that place in the course tab. Selecting
prose creates anchored comments; **Copy for the chat** copies them as text, naming the course,
lesson and step by id, to paste into the project's chat. All prose uses the host's
`@localixai/kit/markdown` renderer, including syntax-highlighted code fences.

## Try it

The app's commands are MCP prompts of Localix Studio's MCP server, named `learning__<command>`. In
the agent's chat they are slash commands; in Claude Code, `/mcp__localix-studio__learning__<command>`
with what you type after it as the one optional argument.

```text
/mcp__localix-studio__learning__create system design for a backend engineer
```

For a targeted lesson repair or explicit regeneration:

```text
/mcp__localix-studio__learning__lesson lesson-id
```

Use `/mcp__localix-studio__learning__adapt` to patch only the affected lesson files and re-activate
the course.

## Related guides

- [Memory and Learning Studio](https://localix.ai/docs/features--learning-loop)

## Source of truth

- [Mini app manifest](mini-app.json) and [agent guide](guide.md)
- [Course activation and step validation](backend/course-bundle.ts)
- [Progress and answer handling](backend/service.ts)
- [Module generation claims and retries](backend/module-generation.ts)
- [Portable import and export](backend/course-portable.ts)
- [Course invalidation and fallback polling](ui/model/courseChanges.ts)
- [Course authoring contract](guide/course-bundle.md)
