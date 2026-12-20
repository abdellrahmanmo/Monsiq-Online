import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Project from "./pages/Project";
import QuestionBank from "./pages/QuestionBank";
import ImageCleanup from "./pages/ImageCleanup";
import Editor from "./pages/Editor";
import Infographic from "./pages/Infographic";
import Slides from "./pages/Slides";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/project/:id"
            element={
              <ProtectedRoute>
                <Project />
              </ProtectedRoute>
            }
          />
          <Route
            path="/questions"
            element={
              <ProtectedRoute>
                <QuestionBank />
              </ProtectedRoute>
            }
          />
          <Route
            path="/image-cleanup"
            element={
              <ProtectedRoute>
                <ImageCleanup />
              </ProtectedRoute>
            }
          />
          <Route
            path="/project/:id/editor"
            element={
              <ProtectedRoute>
                <Editor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/infographic"
            element={
              <ProtectedRoute>
                <Infographic />
              </ProtectedRoute>
            }
          />
          <Route
            path="/slides"
            element={
              <ProtectedRoute>
                <Slides />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
