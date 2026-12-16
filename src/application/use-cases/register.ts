import type { IUserRepository } from "../ports/user.repository.js";
import type { IPasswordHasher } from "../ports/password-hasher.js";
import { User } from "../core/user.entity.js";
import { DomainError } from "../core/domain-error.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
// O bcrypt ignora o que passa de 72 bytes
const MAX_PASSWORD_LENGTH = 72;

export class RegisterUserUseCase {
    constructor(private readonly userRepository: IUserRepository, private readonly passwordHasher: IPasswordHasher){}

    async execute(name: string, email: string, passwordPlain: string): Promise<User> {
        if (!name.trim()) throw new DomainError("Nome obrigatório.");
        if (!EMAIL.test(email)) throw new DomainError("Email inválido.");
        if (passwordPlain.length < MIN_PASSWORD_LENGTH) {
            throw new DomainError(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
        }
        if (Buffer.byteLength(passwordPlain) > MAX_PASSWORD_LENGTH) {
            throw new DomainError(`A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`);
        }

        const existingUser = await this.userRepository.findByEmail(email);
        if (existingUser) throw new DomainError("Email já cadastrado.");

        const hashedPassword = await this.passwordHasher.hash(passwordPlain);

        const user = new User(
            crypto.randomUUID(),
            name,
            email,
            hashedPassword
        )

        await this.userRepository.save(user);
        return user;
    }

}
