// Ambient declarations so `tsc` understands CSS Modules / CSS imports.
declare module "*.module.css" {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module "*.css";
