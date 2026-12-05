/* The constellation lives in one place: /constellation (src/features/network). It shows everything the picture that used
   to be here showed — the talks, letters and book chapters that cite a verse — and also the verses quoted with it, its
   purports, people and places, and any of them can become the new centre. Old links keep working:
   /explore/constellation → /constellation, /explore/constellation/:id → /constellation/verse/:id. */
import { Navigate, useParams } from "react-router-dom";
import { to } from "@/lib/refs";

export default function ConstellationRedirect() {
  const { id } = useParams();
  return <Navigate replace to={id ? to.constellation("verse", id) : to.constellation()} />;
}
