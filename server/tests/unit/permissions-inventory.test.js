import {describe,it,expect,vi} from 'vitest';
import {assertManualTransition} from '../../src/modules/inventory/inventory.service.js';
import {requirePermissions,authorizeRoles} from '../../src/middleware/authorize.js';
import {requirePasswordChange} from '../../src/middleware/requirePasswordChange.js';
describe('circulation security boundaries',()=>{
it.each(['BORROWED','RESERVED','LOST'])('blocks manual release of %s copies',status=>expect(()=>assertManualTransition(status,'AVAILABLE')).toThrow());
it.each(['BORROWED','RESERVED'])('blocks manual assignment of %s',status=>expect(()=>assertManualTransition('AVAILABLE',status)).toThrow());
it('allows maintenance restoration',()=>expect(()=>assertManualTransition('MAINTENANCE','AVAILABLE')).not.toThrow());
it('denies students issue permission',()=>{const next=vi.fn();requirePermissions('ISSUE_BOOK')({user:{role:'STUDENT'}},{},next);expect(next.mock.calls[0][0].code).toBe('FORBIDDEN');});
it('denies librarian waivers',()=>{const next=vi.fn();requirePermissions('WAIVE_FINE')({user:{role:'LIBRARIAN'}},{},next);expect(next.mock.calls[0][0].code).toBe('FORBIDDEN');});
it('allows administrator waivers',()=>{const next=vi.fn();requirePermissions('WAIVE_FINE')({user:{role:'ADMIN'}},{},next);expect(next).toHaveBeenCalledWith();});
it('denies staff-only student access',()=>{const next=vi.fn();authorizeRoles('ADMIN','LIBRARIAN')({user:{role:'STUDENT'}},{},next);expect(next.mock.calls[0][0].statusCode).toBe(403);});
it('requires initial password change',()=>{const next=vi.fn();requirePasswordChange({user:{mustChangePassword:true}},{},next);expect(next.mock.calls[0][0].code).toBe('PASSWORD_CHANGE_REQUIRED');});
});
