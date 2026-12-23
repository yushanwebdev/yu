export const providers = {
  "mega-dev": { name: "MEGA.DEV", logo: "mega-dev.png" },
  maven: { name: "Maven", logo: "maven.svg" },
  "creative-coding-club": { name: "Creative Coding Club", logo: "creative-coding-club.png" },
  "frontend-masters": { name: "Frontend Masters", logo: "frontend-masters.svg" },
  webflow: { name: "Webflow", logo: "webflow.png" },
  linkedin: { name: "LinkedIn Learning", logo: "linkedin.png" },
  udacity: { name: "Udacity", logo: "udacity.svg" },
  sololearn: { name: "SoloLearn", logo: "sololearn.png" },
} as const;

// Newest first. The displayed dates follow the profile.
export const courses = [
  { title: "MEGA Developer", provider: "mega-dev", date: "Nov 2026", id: "mega-developer" },
  { title: "Agentic AI Engineering Bootcamp", provider: "maven", date: "Oct 2026", id: "agentic-ai" },
  { title: "GSAP 3 Express", provider: "creative-coding-club", date: "Oct 2025", id: "gsap-3-express" },
  {
    title: "Web Performance Fundamentals v2",
    provider: "frontend-masters",
    date: "Sep 2025",
    id: "web-performance",
  },
  { title: "Webflow 101", provider: "webflow", date: "Aug 2023 – Aug 2024", id: "webflow-101" },
  {
    title: "React: Creating and Hosting a Full-Stack Site",
    provider: "linkedin",
    date: "Sep 2021",
    id: "full-stack-react",
  },
  { title: "React Nanodegree", provider: "udacity", date: "Apr 2021", id: "react-nanodegree" },
  { title: "Time Management for Busy People", provider: "linkedin", date: "Nov 2020", id: "time-management" },
  {
    title: "Learning TensorFlow with JavaScript",
    provider: "linkedin",
    date: "Nov 2020",
    id: "tensorflow-js",
  },
  { title: "Bootstrap 4 with Sass", provider: "linkedin", date: "Oct 2020", id: "bootstrap-sass" },
  { title: "JavaScript Tutorial", provider: "sololearn", date: "Oct 2020", id: "javascript" },
  { title: "Start a Business Online", provider: "linkedin", date: "Jun 2020", id: "online-business" },
  {
    title: "Learning Composer, the PHP Dependency Manager",
    provider: "linkedin",
    date: "May 2020",
    id: "composer",
  },
  { title: "Learning webpack 4", provider: "linkedin", date: "Apr 2020", id: "webpack" },
  { title: "CSS Fundamentals", provider: "sololearn", date: "May 2018", id: "css" },
  { title: "HTML Fundamentals", provider: "sololearn", date: "Mar 2018", id: "html" },
] as const;
