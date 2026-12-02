import { Route, Routes } from "react-router-dom";
import BrandHeader from "./components/BrandHeader.jsx";
import CardFooter from "./components/CardFooter.jsx";
import GroupInviteCard from "./components/GroupInviteCard.jsx";
import GroupFeedbackPage from "./components/GroupFeedbackPage.jsx";
import GroupPreferencesPage from "./components/GroupPreferencesPage.jsx";

function GroupHome() {
  return (
    <article className="group-page">
      <BrandHeader />
      <div className="group-panel group-panel--notice">
        <p className="group-notice">Open the group link you were sent to join.</p>
      </div>
      <CardFooter />
    </article>
  );
}

// /<groupId> enrollment, /feedback#token, /preferences#token.
// Group IDs are 22-character random strings, so they never collide with the
// fixed paths.
export default function App() {
  return (
    <main className="page shell">
      <Routes>
        <Route path="/" element={<GroupHome />} />
        <Route path="/feedback" element={<GroupFeedbackPage />} />
        <Route path="/preferences" element={<GroupPreferencesPage />} />
        <Route path="/:groupId" element={<GroupInviteCard />} />
        <Route path="*" element={<GroupHome />} />
      </Routes>
    </main>
  );
}
