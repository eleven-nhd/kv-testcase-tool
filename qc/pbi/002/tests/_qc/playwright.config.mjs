const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default {
  testDir: '..',
  testMatch: new RegExp(escape(process.env.QC_FILE) + '$'),
  workers: 1,
  retries: 0,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: process.env.QC_OUTPUT,
  reporter: [['json', { outputFile: process.env.QC_REPORT }]],
  use: { baseURL: "http://localhost:3199" },
};
