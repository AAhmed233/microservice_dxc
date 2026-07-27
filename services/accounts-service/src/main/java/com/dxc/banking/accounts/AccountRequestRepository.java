package com.dxc.banking.accounts;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AccountRequestRepository extends JpaRepository<AccountRequest, Long> {
    List<AccountRequest> findAllByOrderByIdDesc();
    List<AccountRequest> findAllByUsernameOrderByIdDesc(String username);
    List<AccountRequest> findAllByStatusOrderByIdDesc(AccountRequest.Status status);
}
