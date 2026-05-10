# Changelog

All notable changes to this project will be documented in this file (created with git cliff).

## [0.0.1] - 2026-05-10

[Compare with last version](https://github.com/amasotti/gradle-graph/compare/53bf250763aed86b72f7b26a0839501bc8384c16..62f5c708bee05a3ecb6ca57830698a6e89dfbfef)
### 🚀 Features


- Bundling and single exec setup ([eeaa157](https://github.com/amasotti/gradle-graph/commit/eeaa157a96e0739a4b58c6c3bc21633e1b614b4f))

- Improve distribution via bun ([edf1669](https://github.com/amasotti/gradle-graph/commit/edf16699a57e98cb76a8eb5015ed9f9f8e942632))

### 🐛 Bug Fixes


- Compilation with bun ([62f5c70](https://github.com/amasotti/gradle-graph/commit/62f5c708bee05a3ecb6ca57830698a6e89dfbfef))

### ⚙️ Miscellaneous Tasks


- Update plan ([b4867e4](https://github.com/amasotti/gradle-graph/commit/b4867e473d027495b859ba1a8b87568bb50a7c6c))

## [0.0.1-alpha3] - 2026-05-10

[Compare with last version](https://github.com/amasotti/gradle-graph/compare/e6748b882e805796c2e634d95c994b0a8f3bea88..53bf250763aed86b72f7b26a0839501bc8384c16)
### 🚀 Features


- Add banner ([439276d](https://github.com/amasotti/gradle-graph/commit/439276d8c8251cc925c8c83f65d2209ba238e86f))

### 🐛 Bug Fixes


- Error prone UI ([1798129](https://github.com/amasotti/gradle-graph/commit/17981291284abc597752bc40229e9374a2a916af))

### 🚜 Refactor


- Improve and fix high prio flaws in the current MVP ([fc8c92b](https://github.com/amasotti/gradle-graph/commit/fc8c92ba0e38b08244065fff98c44951ad238eb5))

### 🧪 Testing


- Improve and shorten server tests ([4cd5e96](https://github.com/amasotti/gradle-graph/commit/4cd5e96f7eb27e4a766b3f1aa8d1fedb000be810))

### ⚙️ Miscellaneous Tasks


- Format and improve tests ([53bf250](https://github.com/amasotti/gradle-graph/commit/53bf250763aed86b72f7b26a0839501bc8384c16))

## [0.0.1-alpha2] - 2026-05-10

[Compare with last version](https://github.com/amasotti/gradle-graph/compare/acb0b73c426dd08c07033a7694c1194a750f5ee0..e6748b882e805796c2e634d95c994b0a8f3bea88)
### 🚀 Features


- Enhance module handling and improve Cytoscape element selection logic ([661ab23](https://github.com/amasotti/gradle-graph/commit/661ab23c381ef9b9ae34893b9a95c9739d82786a))

- Add layout selection and re-layout functionality to GraphCanvas ([bd93c9f](https://github.com/amasotti/gradle-graph/commit/bd93c9fea4fb7d099d687fc1d502b41d3d02340b))

- Update Cytoscape node and edge styles for improved visualization ([651e3ed](https://github.com/amasotti/gradle-graph/commit/651e3edda20f3b5a7def924c78fc7871adadafca))

- Add gradleCmd option and progress callback to enhance Gradle execution ([a0c2b9f](https://github.com/amasotti/gradle-graph/commit/a0c2b9f549bba3445262dde39e55f2c3868747b7))

- Add progress indicator functionality ([8564450](https://github.com/amasotti/gradle-graph/commit/85644503d9f6248ceca49a91b1cf6bad6e08b380))

- Implement caching for latest dependency versions and add outdated node filtering ([bcb6433](https://github.com/amasotti/gradle-graph/commit/bcb6433b85d3912d271beaa5ba296029a7ad62f6))

- *(ci)* Add release action ([3ab8de9](https://github.com/amasotti/gradle-graph/commit/3ab8de95cab9c9306f42afd0f5d6206d89616263))

## [0.0.1-alpha1] - 2026-05-09

### 🚀 Features


- Init repository ([20998e7](https://github.com/amasotti/gradle-graph/commit/20998e770622e03f4f5e80c38342ec706d57229f))

- *(config)* Add biome configuration for linting and formatting ([58af7eb](https://github.com/amasotti/gradle-graph/commit/58af7ebb4a437a9c8eee782a5a99762bb0489d30))

- Update TypeScript configuration and add module type in package.json ([ade38b8](https://github.com/amasotti/gradle-graph/commit/ade38b801fc456f94f8c096a54cc92da3b717fe5))

- Update dependencies and configuration for TypeScript, PostCSS, and package manager ([1a24505](https://github.com/amasotti/gradle-graph/commit/1a245052ebddfc4946dc2970b5f5e7cd83887136))

- *(ci)* Add CI configuration for linting, typechecking, and testing ([b07bbda](https://github.com/amasotti/gradle-graph/commit/b07bbdab31f1e1d24638af7741cc31591c879913))

- Adapter interface + Gradle text parser ([3c5218d](https://github.com/amasotti/gradle-graph/commit/3c5218d5aa6ffde129c13060bc355cfd727b3db0))

- Implement GAV interface and parsing functions for NodeId management ([2eae1da](https://github.com/amasotti/gradle-graph/commit/2eae1da3e24b0d23e61d5fd4816a876a02cd327d))

- Add caching functionality for Node metadata with read and write operations ([b839928](https://github.com/amasotti/gradle-graph/commit/b839928c7acb9991c3419111bbfa3126b75c3138))

- Enhance license extraction and cache path validation in metadata handling ([e9edcba](https://github.com/amasotti/gradle-graph/commit/e9edcba58a4cbdc48fde29ca1fa5731d1da582a5))

- Improve cache path validation and add test for dual-licensed POM ([a10823b](https://github.com/amasotti/gradle-graph/commit/a10823b6567de5e91a32af11f2fb2e8d1ac0335d))

- Implement configuration loading and merging with CLI flags ([fc80a6c](https://github.com/amasotti/gradle-graph/commit/fc80a6cb29aba89a5faf3d635f1ea4d0d178f81a))

- Add explicit port handling and improve server start logic ([d454004](https://github.com/amasotti/gradle-graph/commit/d454004228543b26cd5217114b6ce2210da86830))

- Enhance configuration error handling and add server start tests ([5aff64c](https://github.com/amasotti/gradle-graph/commit/5aff64c2f9f1b765e5b5ef1414e2971bf6fe0230))

- Add initial UI components and integrate graph data handling ([695f9fe](https://github.com/amasotti/gradle-graph/commit/695f9fe6b8fe2fdd5ede17a3dfb8741999b3e4ea))

- Add static handler tests for serving assets and handling errors ([eef21f5](https://github.com/amasotti/gradle-graph/commit/eef21f59bad3abc00b6bb5fe1b87e84f7a04bb29))

- Update package.json exports structure and enhance typecheck script ([720ce69](https://github.com/amasotti/gradle-graph/commit/720ce6981a728ad31dbaf4fcd8da133c045caf0e))

- Add Vue linter overrides for unused imports and variables ([acb0b73](https://github.com/amasotti/gradle-graph/commit/acb0b73c426dd08c07033a7694c1194a750f5ee0))

### 🐛 Bug Fixes


- *(cli)* Add log file rotation, fix path.basename, strengthen dir-name test ([d0138f7](https://github.com/amasotti/gradle-graph/commit/d0138f7f6bea779726ee607c1e6b75b0b629f8d5))

- *(cli)* Settled guard in exec, graceful log fallback, fix multi-line include regex ([a7df464](https://github.com/amasotti/gradle-graph/commit/a7df464676c3f8cebbc38bbd1738451e5bdf6c8c))

- Ensure modules and warnings are spread into new arrays for immutability ([7e367f2](https://github.com/amasotti/gradle-graph/commit/7e367f24827a7722ef2ca74d1ecc58809647bd94))

### 🚜 Refactor


- *(shared)* Extract named interfaces, add artifact field to CytoscapeNodeData ([17f7ae3](https://github.com/amasotti/gradle-graph/commit/17f7ae31dcc8122076fd06062303310a1ae1ca0a))

- Reorder imports and simplify regex matching in Gradle detection ([ec0df99](https://github.com/amasotti/gradle-graph/commit/ec0df9989afce88cf141cf9d8e87656721e17dad))

- Clean up code formatting and improve readability in configuration and error handling ([c6e2c26](https://github.com/amasotti/gradle-graph/commit/c6e2c264541dc091afb2d0bc6c69735cdcae40a3))

### 🧪 Testing


- Add additional node and edge assertions for Gradle output fixtures ([d32f417](https://github.com/amasotti/gradle-graph/commit/d32f417d2dcbac12286d04aeb3d60104c80f25bd))

- Improve error message clarity for server start conflicts ([ff6da1d](https://github.com/amasotti/gradle-graph/commit/ff6da1d649995f726c696d435dd9a04a35045bb6))

### ⚙️ Miscellaneous Tasks


- *(scaffold)* Initialize pnpm monorepo with shared/cli/ui packages ([78edee8](https://github.com/amasotti/gradle-graph/commit/78edee82ba17b41c5586edb3c63186b1aa9b8a2b))

- *(scaffold)* Add cli tests/fixtures dir ([269c539](https://github.com/amasotti/gradle-graph/commit/269c539a19c91969ef88cf661e03eaad188ea84f))

- *(scaffold)* Fix tsconfig composite conflict, cjs export, vitest passWithNoTests ([5354af7](https://github.com/amasotti/gradle-graph/commit/5354af71fee7e1deb6ee21c5517a9a4fd956c894))

- Add node_modules to gitignore ([e7309d6](https://github.com/amasotti/gradle-graph/commit/e7309d6d6104f4db50942f7ed7037345077540e4))

- Run formatter ([8e414e2](https://github.com/amasotti/gradle-graph/commit/8e414e29c58ca83e915e720e2e98f793c1156f82))

- Update actions ([58d71fb](https://github.com/amasotti/gradle-graph/commit/58d71fbb261199cde2ff41f9dff635d92d591900))

<!-- generated by git-cliff -->
