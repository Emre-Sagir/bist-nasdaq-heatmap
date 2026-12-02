/** @type {import('next').NextConfig} */
const isGitHubActions = process.env.GITHUB_ACTIONS === "true";
const repoFullName = process.env.GITHUB_REPOSITORY || "";
const repoName = repoFullName.split("/")[1] || "";
const isUserOrOrgPage = repoName.endsWith(".github.io");
const basePath =
  isGitHubActions && repoName && !isUserOrOrgPage ? `/${repoName}` : "";

const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
