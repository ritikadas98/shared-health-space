import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import {
  AccountsPlaceholder,
  ChangesPlaceholder,
  ChatsPlaceholder,
  RecordsPlaceholder,
} from "./screens/Placeholders";
import { Disagree } from "./screens/Disagree";
import { Intro } from "./screens/Intro";
import { Invite } from "./screens/Invite";
import { People } from "./screens/People";
import { Preview } from "./screens/Preview";
import { Sharing } from "./screens/Sharing";
import { Source } from "./screens/Source";
import { Start } from "./screens/Start";
import { Summary } from "./screens/Summary";
import { TwoViews } from "./screens/TwoViews";
import { UpToSpeed } from "./screens/UpToSpeed";

/** Every route. Screens 1 to 4, 8 to 11 and 14 are real. Later tasks swap each placeholder for its real screen. */
export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/intro" element={<Intro />} />
        <Route path="/start" element={<Start />} />
        <Route path="/home" element={<Summary />} />
        <Route path="/home/source/:paperId/:passageId" element={<Source />} />
        <Route path="/home/disagree" element={<Disagree />} />
        <Route path="/home/up-to-speed" element={<UpToSpeed />} />
        <Route path="/home/changes" element={<ChangesPlaceholder />} />
        <Route path="/home/*" element={<Navigate to="/home" replace />} />
        <Route path="/chats/*" element={<ChatsPlaceholder />} />
        <Route path="/records/*" element={<RecordsPlaceholder />} />
        <Route path="/accounts/*" element={<AccountsPlaceholder />} />
        <Route path="/people/invite" element={<Invite />} />
        <Route path="/people/sharing" element={<Sharing />} />
        <Route path="/people/two-views" element={<TwoViews />} />
        <Route path="/people" element={<People />} />
        <Route path="/people/*" element={<Navigate to="/people" replace />} />
      </Route>
      <Route path="/preview" element={<Preview />} />
      <Route path="*" element={<Navigate to="/intro" replace />} />
    </Routes>
  );
}
