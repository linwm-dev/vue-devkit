#!/usr/bin/env node
// pnpm create vue-devkit <目录> [选项] 等价于 vue-devkit create <目录> [选项]。
// 包名遵循 create-* 约定，让 pnpm create / npm create / yarn create 都能找到；实际逻辑全部在 @vue-devkit/cli 中。
import { runCli } from '@vue-devkit/cli';

process.exitCode = await runCli(['create', ...process.argv.slice(2)]);
