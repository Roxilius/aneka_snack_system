// Import file .sql (drizzle migrations) sebagai string via babel-plugin-inline-import.
declare module "*.sql" {
  const content: string;
  export default content;
}
