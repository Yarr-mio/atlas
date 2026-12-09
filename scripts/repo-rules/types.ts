export interface Violation {
  rule: string;
  message: string;
  files: string[];
}

export interface ChangedFile {
  status: string;
  path: string;
}
