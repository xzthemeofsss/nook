import { create } from "zustand";

type CreateTaskStore = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

export const useCreateTaskStore = create<CreateTaskStore>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
