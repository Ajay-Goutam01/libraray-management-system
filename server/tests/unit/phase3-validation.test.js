import { describe, expect, it } from 'vitest';
import { createStudent, selfUpdate } from '../../src/modules/students/students.validation.js';
import { bookSchema, bulkCopySchema } from '../../src/modules/books/books.validation.js';
import { categoryCreateSchema } from '../../src/modules/categories/categories.validation.js';
import { parsePagination } from '../../src/utils/pagination.js';
import { ApiError } from '../../src/utils/ApiError.js';

describe('phase 3 input contracts', () => {
  it('rejects invalid student data and restricted self fields', () => {
    expect(createStudent.safeParse({ name: 'A' }).success).toBe(false);
    expect(selfUpdate.safeParse({ enrollmentNumber: 'SHOULD-NOT-PASS' }).success).toBe(true);
    expect(selfUpdate.parse({ enrollmentNumber: 'SHOULD-NOT-PASS' })).toEqual({});
  });
  it('validates book, category, and bounded bulk-copy input', () => {
    expect(bookSchema.safeParse({ title: '', author: '', publisher: '', publicationYear: 1, edition: '', language: '', description: '', categoryId: 'bad', shelfLocation: '' }).success).toBe(false);
    expect(categoryCreateSchema.safeParse({ name: '' }).success).toBe(false);
    expect(bulkCopySchema.safeParse({ quantity: 101 }).success).toBe(false);
    expect(bulkCopySchema.safeParse({ quantity: 100 }).success).toBe(true);
  });
  it('enforces pagination bounds', () => {
    expect(parsePagination({})).toMatchObject({ page: 1, limit: 20 });
    expect(() => parsePagination({ limit: 101 })).toThrow(ApiError);
  });
});
