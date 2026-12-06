import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { AccountsPlaceholder } from "./screens/Placeholders";
import { AddRecord } from "./screens/AddRecord";
import { Ask } from "./screens/Ask";
import { Changes } from "./screens/Changes";
import { Disagree } from "./screens/Disagree";
import { Explained } from "./screens/Explained";
import { Intro } from "./screens/Intro";
import { Invite } from "./screens/Invite";
import { People } from "./screens/People";
import { Preview } from "./screens/Preview";
import { RecordPage, Records } from "./screens/Records";
import { Sharing } from "./screens/Sharing";
import { Source } from "./screens/Source";
import { Start } from "./screens/Start";
import { Summary } from "./screens/Summary";
import { TwoViews } from "./screens/TwoViews";
import { UpToSpeed } from "./screens/UpToSpeed";
import { WhatIRead } from "./screens/WhatIRead";

/** Every route. Screens 1 to 14 are real, except Accounts, which is a stand-in. */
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
        <Route path="/home/changes" element={<Changes />} />
        <Route path="/home/*" element={<Navigate to="/home" replace />} />
        <Route path="/chats/*" element={<Ask />} />
        <Route path="/records" element={<Records />} />
        <Route path="/records/add" element={<AddRecord />} />
        <Route path="/records/read" element={<WhatIRead />} />
        <Route path="/records/explained" element={<Explained />} />
        <Route path="/records/:paperId" element={<RecordPage />} />
        <Route path="/records/*" element={<Navigate to="/records" replace />} />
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
