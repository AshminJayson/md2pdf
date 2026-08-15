#!/usr/bin/env node
import { buildProgram } from "../src/cli.ts";

buildProgram()
  .parseAsync(process.argv)
  .catch((err: Error) => {
    console.error(`md2pdf: ${err.message}`);
    process.exit(1);
  });
