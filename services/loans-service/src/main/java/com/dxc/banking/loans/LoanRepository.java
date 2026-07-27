package com.dxc.banking.loans;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoanRepository extends JpaRepository<Loan, Long> {
    List<Loan> findAllByOrderByIdDesc();
    List<Loan> findAllByAccountIdOrderByIdDesc(Long accountId);
    List<Loan> findAllByAccountIdInOrderByIdDesc(List<Long> accountIds);
}
