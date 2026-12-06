import type { ColumnFiltersState } from "@tanstack/react-table";
import { users } from "./users";

// Sample data type
export type Person = {
  id: number;
  firstName: string;
  lastName: string;
  age: number;
  status: "active" | "inactive";
  email: string;
  birthdate: string;
  hiringDate: string;
  salary: number;
  teams: string[];
};

// API Request/Response types
export interface PersonsRequest {
  pagination: {
    pageIndex: number;
    pageSize: number;
  };
  filters: ColumnFiltersState;
}

export interface PersonsResponse {
  data: Person[];
  pageCount: number;
  rowCount: number;
}

// Store generated data
let allPersons: Person[] = [];

// Helper function to check if filter value is empty
function isEmptyFilterValue(value: unknown) {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value) && value.length === 0) return true;
  if (typeof value === "string" && value.trim() === "") return true;
  return false;
}

/** The teams a person can be in. */
export const teams = ["finance", "sales", "hr", "dev"] as const;

/**
 * Mock API function for fetching the teams, slower than the persons so a
 * saved teams Filter waits for them. Rejects when `fail` is set.
 */
export const fetchTeams = async (fail = false): Promise<typeof teams> => {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  if (fail) throw new Error("Teams are unavailable");
  return teams;
};

// The local calendar day of a Date, as "YYYY-MM-DD"
const toDay = (date: Date) =>
  `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

// Mock API function for fetching persons with server-side processing
export const fetchPersons = async (
  request: PersonsRequest
): Promise<PersonsResponse> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Generate data if not already done
  if (allPersons.length === 0) {
    allPersons = users as Person[];
  }

  let filteredPersons = [...allPersons];

  // Apply column filters
  request.filters.forEach((filter) => {
    // Skip empty filters
    if (isEmptyFilterValue(filter.value)) {
      return;
    }

    if (filter.id === "firstName") {
      const text = String(filter.value).toLowerCase();
      filteredPersons = filteredPersons.filter((person) =>
        person.firstName.toLowerCase().includes(text)
      );
    }

    if (filter.id === "email") {
      const text = String(filter.value).toLowerCase();
      filteredPersons = filteredPersons.filter((person) =>
        person.email.toLowerCase().includes(text)
      );
    }

    if (filter.id === "active") {
      const active = filter.value as boolean;
      filteredPersons = filteredPersons.filter(
        (person) => (person.status === "active") === active
      );
    }

    if (filter.id === "lastName") {
      const { from, to } = filter.value as { from: string; to: string };
      filteredPersons = filteredPersons.filter((person) => {
        const initial = person.lastName.charAt(0).toUpperCase();
        return initial >= from && initial <= to;
      });
    }

    if (filter.id === "age") {
      const age = Number(filter.value);
      if (!isNaN(age)) {
        filteredPersons = filteredPersons.filter(
          (person) => person.age === age
        );
      }
    }

    if (filter.id === "status") {
      const status = filter.value as string;
      filteredPersons = filteredPersons.filter(
        (person) => person.status === status
      );
    }

    // Date Filters hold Dates at local midnight; persons hold "YYYY-MM-DD"
    // days, compared as text so no time zone shifts them.
    if (filter.id === "birthdate") {
      const day = toDay(filter.value as Date);
      filteredPersons = filteredPersons.filter((person) => person.birthdate === day);
    }

    if (filter.id === "hiringDate") {
      const { from, to } = filter.value as { from?: Date; to?: Date };
      const first = from && toDay(from);
      const last = to && toDay(to);
      filteredPersons = filteredPersons.filter(
        (person) =>
          (first === undefined || person.hiringDate >= first) && (last === undefined || person.hiringDate <= last)
      );
    }

    if (filter.id === "salary") {
      // Handle both tuple [min, max] and object {min, max} formats
      let min: number | undefined;
      let max: number | undefined;
      
      if (Array.isArray(filter.value)) {
        // Always use [min, max] order
        min = filter.value[0];
        max = filter.value[1];
        
        // Convert -1 placeholders to undefined
        if (min === -1) min = undefined;
        if (max === -1) max = undefined;
        
        // Skip processing if no valid values
        if (min === undefined && max === undefined) {
          return;
        }
      } else if (filter.value && typeof filter.value === 'object') {
        ({ min, max } = filter.value as { min?: number; max?: number });
      }
      
      filteredPersons = filteredPersons.filter((person) => {
        if (min !== undefined && max !== undefined) {
          return person.salary >= min && person.salary <= max;
        } else if (min !== undefined) {
          return person.salary >= min;
        } else if (max !== undefined) {
          return person.salary <= max;
        }
        return true;
      });
    }

    if (filter.id === "teams") {
      const selectedTeams = filter.value as string[];
      filteredPersons = filteredPersons.filter((person) => {
        return selectedTeams.some(team => person.teams.includes(team));
      });
    }
  });

  // Calculate pagination
  const { pageIndex, pageSize } = request.pagination;
  const startRow = pageIndex * pageSize;
  const endRow = startRow + pageSize;
  const paginatedPersons = filteredPersons.slice(startRow, endRow);

  return {
    data: paginatedPersons,
    pageCount: Math.ceil(filteredPersons.length / pageSize),
    rowCount: filteredPersons.length,
  };
};
