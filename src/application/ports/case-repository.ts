export type CaseSolution = {
    id: string;
    expectedCulpritId: number;
}

export interface ICaseRepository {
    getCaseSolution(caseId: string): Promise<CaseSolution | null>;
}