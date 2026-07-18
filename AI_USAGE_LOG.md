# AI Usage Log — InternLoom Backend

**Tool used**: Antigravity (Google DeepMind AI coding assistant)

**What AI helped with**:
- Scaffolding the module structure (routes/controller/service/validation) for the 5 remaining modules.
- Writing the matching engine scoring logic and the profile completeness calculator.
- Drafting the in-memory rate limiter (sliding window, no external library).
- Writing the concurrent apply stress-test script.
- Generating boilerplate Zod validation schemas and Prisma transaction patterns.

**What was written by hand / verified manually**:
- All database schema decisions were made before AI assistance (schema.prisma unchanged).
- The auth module, middleware, and utilities were pre-existing human-authored code.
- State machine transitions and business rules (auto-close, auto-reopen, lifecycle enforcement)
  were specified and reviewed manually.
- All generated code was reviewed for correctness against the problem statement.

**Total AI-assisted LOC**: ~900 lines across 20 new files.
