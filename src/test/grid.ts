import type { GridApi } from 'ag-grid-community';

// 테스트에서 가장 최근에 생성된 grid의 api를 얻기 위한 보관소 (setup.ts가 채움)
export const gridApis: GridApi[] = [];

export const lastGridApi = <T>() => gridApis[gridApis.length - 1] as unknown as GridApi<T>;
