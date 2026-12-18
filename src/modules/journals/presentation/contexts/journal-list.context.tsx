"use client";
import { createContext, useContext, useState } from "react";
import {
  JournalBasicDto
} from "../../application/dto/dtos.types";

// Define the type for the context state
interface JournalListContextState {
  journals: JournalBasicDto[];
  setJournals: (journals: JournalBasicDto[]) => void;
}

// Create the context with an initial state
const JournalListContext = createContext<JournalListContextState | undefined>(
  undefined
);

// Create a custom hook to use the JournalContext
export const useJournalListContext = () => {
  const context = useContext(JournalListContext);
  if (!context) {
    throw new Error("useJournalContext must be used within a JournalProvider");
  }
  return context;
};

// Create a provider component
export const JournalListProvider: React.FC<{
  initialState: JournalBasicDto[];
  children: React.ReactNode;
}> = ({ initialState, children }) => {
  // The server layout re-renders on every navigation (router.refresh, sign-in)
  // and hands us a fresh list. Mirroring it into state kept the FIRST list
  // forever - an empty list from a signed-out render stayed empty even after
  // signing in. Adjusting during render (React's "derive state from props"
  // pattern) adopts each new list without an effect-induced extra paint.
  const [journals, setJournals] = useState(initialState);
  const [syncedFrom, setSyncedFrom] = useState(initialState);
  if (initialState !== syncedFrom) {
    setSyncedFrom(initialState);
    setJournals(initialState);
  }

  return (
    <JournalListContext.Provider value={{ journals, setJournals }}>
      {children}
    </JournalListContext.Provider>
  );
};
