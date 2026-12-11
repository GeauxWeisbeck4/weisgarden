# WeisGarden

My digital garden, created with Astro and made possible by the [Cactus Theme](https://github.com/chrismwilliams/astro-theme-cactus/) by [@chrismwilliams](https://github.com/chrismwilliams) - seriously, thank you for the sick setup.

A place for sharing ideas, playing with things, and creating polished pieces of content to share knowledge and important themes,  that encompass a lot of territory. I'm a very intense learner and passionate about what I do and what I believe in. My goal is to showcase these things in my writing and other things I create.

You will find everything from how to start a business, creating apps, computer science, anti-surveillance/cybersecurity knowledge, economics, psychology, philosophy, morality, politics, societal trends, corruption, democracy, techno-facism, Orwell, David Foster Wallace, Martin Luther King Jr., Zen Buddhism, mindfulness, and most important personal growth and self care.

I just overcame the most difficult period of my life which was the most important learning experience of my life. Rather then let those struggles determine the course of my life, I am going to choose to make that experience a tool for me to help others and to improve my own life.

I appreciate you checking out my project and if you want to get involved, feel free to contribute in any way. I am building a community that may be a good way to discuss some of the more important things that need to be talked about.

## Phase One: Getting Project Setup

Starting a new project and decided on my favorite Astro template that mirrors my vision for this digital garden. Here are the next steps to complete this phase of the project:

- [ ] Update meta and config information to fit WeisGarden
- [ ] Create a journal section for daily journal entries
- [ ] Create a garden section that displays seedlings, works in-progress, and published content and projects.
- [ ] Create a portfolio section showcasing my work and where you can find it
- [ ] Support me section to help make some money from supporters
- [ ] Links section for sharing resources and cool stuff

## Testing

Tests live in `test/` and run with [Vitest](https://vitest.dev). They're split into three projects:

| Command             | What it checks                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm test`         | Unit tests for `src/` (utils, data layer, markdown plugins, endpoints, config). Fast, no build needed.  |
| `pnpm test:content` | The real files in `src/content`: frontmatter, broken `[[wiki-links]]`, links to source paths that 404.  |
| `pnpm test:build`   | Builds the site, then checks `dist/`: key pages, page metadata, internal links, feeds, og-images.       |
| `pnpm test:watch`   | Unit tests in watch mode.                                                                               |
| `pnpm coverage`     | Unit tests with a coverage report in `coverage/`.                                                       |

Astro's virtual modules (`astro:content`, `astro:env/server`, `astro:config/server`) are replaced by
stand-ins in `test/mocks/`, and `test/fixtures/entries.ts` builds note/post/journal entries for tests.

## More to come soon

Stay tuned!
