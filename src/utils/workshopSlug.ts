export const slugifyWorkshop = (name: string): string =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const workshopLearnPath = (name: string): string =>
  `/workshop-learn/${slugifyWorkshop(name)}`;
