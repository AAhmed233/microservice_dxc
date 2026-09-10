package com.dxc.banking.accounts;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findAllByOrderByIdDesc();
    List<Account> findAllByOwnerUsernameOrderByIdDesc(String ownerUsername);
    Optional<Account> findByIban(String iban);

    // Verrou pessimiste : indispensable pour lire-puis-modifier un solde sans
    // condition de course (deux virements concurrents sur le meme compte ne
    // doivent jamais tous les deux reussir sur la base du meme solde de depart).
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.id = :id")
    Optional<Account> findByIdForUpdate(@Param("id") Long id);
}
