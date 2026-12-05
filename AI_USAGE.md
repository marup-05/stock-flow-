# AI Usage Documentation

## 1. AI Tools Used
- ChatGPT
- OpenCode

## 2. Prompts Used

### Prompt 1: Project Setup & Dashboard UI
I am building a project named **StockFlow – Smart Inventory & Order Management System** for a Full-Stack Developer Intern Technical Assessment.

## 1. Technology Restrictions
- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- LocalStorage for data persistence (implemented in later stages).
- Git and GitHub.
- Do NOT use React, Next.js, Vue, or any frontend framework.
- Do NOT use a backend or external database.

## 2. First Inspect the Project
Inspect my existing project structure before making changes.

Use these existing files:
- index.html
- css/style.css
- js/app.js

Do not create unnecessary files or modify unrelated files.

## 3. Dashboard Design

Create a modern, professional inventory management dashboard.

Design requirements:
- Modern dark theme.
- Fixed left sidebar.
- StockFlow logo and subtitle.
- Sidebar navigation with icons.
- Main dashboard header with title and subtitle.
- Welcome banner with gradient background.
- Four statistics cards:
  1. Total Products
  2. Total Orders
  3. Total Revenue
  4. Low-stock Products
- Recent Orders section.
- Top-selling Products section.
- Clean typography, spacing, borders, and professional styling.
- Responsive design for desktop, tablet, and mobile.

Use my provided dashboard screenshot as a visual reference if available.

Do not permanently hardcode the screenshot's sample statistics. Use temporary sample data only for the initial UI preview.

## 4. Navigation Requirements (Very Important)

Implement fully functional Single Page Application (SPA)-style navigation using Vanilla JavaScript.

Create five separate content sections inside the same index.html:

1. Dashboard
2. Products
3. Inventory
4. Orders
5. Activity

Navigation functionality:
- Clicking a sidebar menu item must display its corresponding section.
- Hide all other sections when one section is active.
- Update the active sidebar menu styling.
- Keep the sidebar visible while switching sections.
- Update the browser URL hash when navigating.

Example URLs:
- #dashboard
- #products
- #inventory
- #orders
- #activity

Additional requirements:
- Support browser Back and Forward navigation.
- Support direct navigation using URL hashes.
- Preserve the correct active section after page refresh.
- Do not reload the entire page when switching sections.
- Use one index.html file only.
- Do not create separate HTML pages for each module.
- Keep navigation logic simple and readable.

For now, the four non-dashboard sections can contain simple placeholder headings. Their actual functionality will be implemented in later development stages.

## 5. Coding Instructions
1. Keep HTML, CSS, and JavaScript in separate files.
2. Use simple and readable Vanilla JavaScript.
3. Use semantic HTML.
4. Write clean and understandable code.
5. Use proper CSS organization.
6. Ensure all navigation buttons work.
7. Do not introduce unnecessary libraries or dependencies.
8. Do not implement Product, Inventory, or Order business logic yet.
9. Do not modify README.md, AI_USAGE.md, or AGENTS.md.
10. Do not unnecessarily change the existing project structure.

## 6. Completion Report

After completing the task:
- List all files you modified.
- Explain what you implemented in each file.
- Explain how the navigation works.
- Explain how to run the project using VS Code Live Server.
- Mention any unfinished functionality honestly.
- Do not claim that unfinished features are complete.

**Important:** Complete only the project setup and initial dashboard UI. Do not start implementing the next development stages.

