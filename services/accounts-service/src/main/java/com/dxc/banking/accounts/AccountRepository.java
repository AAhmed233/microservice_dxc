package com.dxc.banking.accounts;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findAllByOrderByIdDesc();
    List<Account> findAllByOwnerUsernameOrderByIdDesc(String ownerUsername);
    Optional<Account> findByIban(String iban);
}
