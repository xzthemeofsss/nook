import { create } from "zustand";

type SearchMenuStore = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

export const useSearchMenuStore = create<SearchMenuStore>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
