import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import Landing from "./pages/Landing";
import TeacherCreate from "./pages/TeacherCreate";
import TeacherRoom from "./pages/TeacherRoom";
import StudentJoin from "./pages/StudentJoin";
import StudentRoom from "./pages/StudentRoom";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/teacher" element={<TeacherCreate />} />
        <Route path="/teacher/:code" element={<TeacherRoom />} />
        <Route path="/student" element={<StudentJoin />} />
        <Route path="/student/:code" element={<StudentRoom />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
