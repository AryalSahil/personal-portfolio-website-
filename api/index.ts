import { createPortfolioApp, resolveWritableDirs } from '../server/app.ts';

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const rootDir = process.cwd();
const dirs = resolveWritableDirs(rootDir, isServerless);

const { app, attachErrorHandler } = createPortfolioApp({
  dataDir: dirs.dataDir,
  uploadDir: dirs.uploadDir,
  isServerless,
  storageWarning: dirs.storageWarning,
});

attachErrorHandler();

export default app;
