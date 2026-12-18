# Cafe Website — Agent Starter Pack

This folder is the project brief and working agreement for AI coding agents.

## Start here
1. Read `AGENTS.md` completely.
2. Read `docs/PROJECT_BRIEF.md`, `docs/DESIGN_SYSTEM.md`, and `docs/ARCHITECTURE.md`.
3. Ask the owner for missing business facts before inventing them. See `docs/OPEN_DECISIONS.md`.
4. Create/update `docs/IMPLEMENTATION_PLAN.md` before substantial implementation.
5. Work in small, reviewable milestones. Run checks and report evidence.

## Suggested repository layout

```text
cafe-website/
├── AGENTS.md
├── README.md
├── .env.example
├── .gitignore
├── docs/
│   ├── PROJECT_BRIEF.md
│   ├── DESIGN_SYSTEM.md
│   ├── ARCHITECTURE.md
│   ├── DATA_MODEL.md
│   ├── SECURITY.md
│   ├── SEO_AND_ANALYTICS.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ACCEPTANCE_CRITERIA.md
│   └── OPEN_DECISIONS.md
└── .agents/
    └── skills/
        ├── frontend-ui/SKILL.md
        ├── backend-api/SKILL.md
        ├── database/SKILL.md
        ├── qa-browser/SKILL.md
        └── seo-local/SKILL.md
```

Copy the files into the root of the actual repository. Keep `.env` out of Git.
